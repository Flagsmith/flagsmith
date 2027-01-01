import jwt
import pytest
import responses as responses_lib
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from organisations.models import Organisation
from tests.test_helpers import OIDCIssuerStub
from trust_relationships.exceptions import (
    InvalidTokenError,
    NoMatchingTrustRelationshipError,
)
from trust_relationships.models import TrustRelationship
from trust_relationships.serializers import TrustRelationshipSerializer
from trust_relationships.services import (
    create_trust_relationship,
    decode_access_token,
    exchange_oidc_token,
)
from trust_relationships.types import ClaimRule


def test_exchange_oidc_token__matching_token__returns_access_token(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        repository="Flagsmith/flagsmith",
    )

    # When
    result = exchange_oidc_token(
        token, organisation_id=github_trust_relationship.organisation_id
    )

    # Then
    assert result.expires_in == 3600
    access_token_claims = decode_access_token(result.access_token)
    assert access_token_claims["trust_relationship_id"] == github_trust_relationship.id
    assert access_token_claims["sub"] == "repo:Flagsmith/flagsmith:ref:refs/heads/main"
    assert log.has(
        "token.exchanged",
        organisation__id=github_trust_relationship.organisation_id,
        trust_relationship__id=github_trust_relationship.id,
        token__sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        legacy=False,
    )


def test_exchange_oidc_token__audience_list_including_instance__returns_access_token(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud=["https://example.com", instance_audience],
        repository="Flagsmith/flagsmith",
    )

    # When
    result = exchange_oidc_token(
        token, organisation_id=github_trust_relationship.organisation_id
    )

    # Then
    access_token_claims = decode_access_token(result.access_token)
    assert access_token_claims["trust_relationship_id"] == github_trust_relationship.id


def test_exchange_oidc_token__github_default_audience__raises_invalid(
    oidc_issuer: OIDCIssuerStub,
    legacy_github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given: a token for GitHub's default audience, which other services
    # receive too, naming the organisation of a trust relationship that
    # still has that audience
    token = oidc_issuer.sign_token(
        aud="https://github.com/Flagsmith",
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(InvalidTokenError) as exc_info:
        exchange_oidc_token(
            token,
            organisation_id=legacy_github_trust_relationship.organisation_id,
        )
    assert exc_info.value.detail == (
        "Token audience must be 'https://flagsmith.example.com'."
    )
    assert log.has(
        "token.rejected",
        reason="audience_mismatch",
        organisation__id=legacy_github_trust_relationship.organisation_id,
    )


def test_exchange_oidc_token__no_audience__raises_invalid(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
) -> None:
    # Given
    token = oidc_issuer.sign_token(repository="Flagsmith/flagsmith")

    # When / Then
    with pytest.raises(InvalidTokenError):
        exchange_oidc_token(
            token, organisation_id=github_trust_relationship.organisation_id
        )


def test_exchange_oidc_token__other_organisation__raises_no_match(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given: a token naming an organisation with no trust relationships
    other_organisation = Organisation.objects.create(name="Other")
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(NoMatchingTrustRelationshipError):
        exchange_oidc_token(token, organisation_id=other_organisation.id)
    assert log.has(
        "token.rejected",
        reason="unknown_issuer",
        organisation__id=other_organisation.id,
    )


def test_exchange_oidc_token__matching_trust_relationship_in_other_organisation__uses_named_one(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
) -> None:
    # Given: another organisation trusting the same repository
    other_organisation = Organisation.objects.create(name="Other")
    create_trust_relationship(
        organisation_id=other_organisation.id,
        name="GitHub Actions",
        issuer="https://token.actions.githubusercontent.com",
        is_admin=True,
        claim_rules=[{"claim": "repository", "values": ["Flagsmith/flagsmith"]}],
    )
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
    )

    # When
    result = exchange_oidc_token(
        token, organisation_id=github_trust_relationship.organisation_id
    )

    # Then
    access_token_claims = decode_access_token(result.access_token)
    assert access_token_claims["trust_relationship_id"] == github_trust_relationship.id


def test_exchange_oidc_token__legacy_trust_relationship__matches_with_organisation(
    oidc_issuer: OIDCIssuerStub,
    legacy_github_trust_relationship: TrustRelationship,
    instance_audience: str,
) -> None:
    # Given: an existing workflow updated to name its organisation, without
    # recreating its trust relationship
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
    )

    # When
    result = exchange_oidc_token(
        token,
        organisation_id=legacy_github_trust_relationship.organisation_id,
    )

    # Then
    access_token_claims = decode_access_token(result.access_token)
    assert (
        access_token_claims["trust_relationship_id"]
        == legacy_github_trust_relationship.id
    )


@pytest.mark.parametrize(
    "claim_rules",
    [
        pytest.param([], id="no-rules"),
        pytest.param(
            [{"claim": "environment", "values": ["production"]}],
            id="github-without-repository-rule",
        ),
        pytest.param(
            [{"claim": "repository", "values": ["*/*"]}],
            id="github-repository-any-owner",
        ),
    ],
)
@pytest.mark.parametrize("name_organisation", [True, False])
def test_exchange_oidc_token__unbound_persisted_claim_rules__raises_no_match(
    oidc_issuer: OIDCIssuerStub,
    legacy_github_trust_relationship: TrustRelationship,
    instance_audience: str,
    claim_rules: list[ClaimRule],
    name_organisation: bool,
) -> None:
    # Given: a legacy trust relationship saved before claim rules were
    # validated, and a token its rules would match from another repository
    legacy_github_trust_relationship.claim_rules = claim_rules
    legacy_github_trust_relationship.save()
    token = oidc_issuer.sign_token(
        aud=(
            instance_audience if name_organisation else "https://github.com/Flagsmith"
        ),
        repository="SomeoneElse/repo",
        environment="production",
    )

    # When / Then
    with pytest.raises(NoMatchingTrustRelationshipError):
        exchange_oidc_token(
            token,
            organisation_id=(
                legacy_github_trust_relationship.organisation_id
                if name_organisation
                else None
            ),
        )


def test_exchange_oidc_token__claim_rules_mismatch__raises_no_match(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        repository="SomeoneElse/repo",
    )

    # When / Then
    with pytest.raises(NoMatchingTrustRelationshipError):
        exchange_oidc_token(
            token, organisation_id=github_trust_relationship.organisation_id
        )
    assert log.has("token.rejected", reason="no_match")


def test_exchange_oidc_token__token_matching_multiple__raises_invalid(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    organisation: Organisation,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given: a second trust relationship in the organisation whose rules the
    # token also matches
    create_trust_relationship(
        organisation_id=organisation.id,
        name="GitHub Actions (CI)",
        issuer="https://token.actions.githubusercontent.com",
        is_admin=True,
        claim_rules=[{"claim": "repository_owner", "values": ["Flagsmith"]}],
    )
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
        repository_owner="Flagsmith",
    )

    # When / Then
    with pytest.raises(InvalidTokenError) as exc_info:
        exchange_oidc_token(token, organisation_id=organisation.id)
    assert exc_info.value.detail == "Token matches multiple trust relationships."
    assert log.has("token.rejected", reason="ambiguous")


def test_exchange_oidc_token__issuer_with_trailing_slash__matches(
    organisation: Organisation,
    responses: responses_lib.RequestsMock,
    mocker: MockerFixture,
    instance_audience: str,
) -> None:
    # Given: a trust relationship whose issuer ends in a slash, as Auth0's
    # does, created through the serializer the API writes through
    issuer = "https://tenant.eu.auth0.com/"
    serializer = TrustRelationshipSerializer(
        data={
            "name": "Auth0",
            "issuer": issuer,
            "claim_rules": [{"claim": "sub", "values": ["client-id@clients"]}],
            "is_admin": True,
        }
    )
    assert serializer.is_valid(), serializer.errors
    trust_relationship = serializer.save(
        organisation_id=organisation.id, created_by=None
    )
    oidc_issuer = OIDCIssuerStub(issuer)
    responses.add(
        responses_lib.GET,
        "https://tenant.eu.auth0.com/.well-known/openid-configuration",
        json={"jwks_uri": "https://tenant.eu.auth0.com/.well-known/jwks"},
    )
    mocker.patch.object(jwt.PyJWKClient, "fetch_data", return_value=oidc_issuer.jwks)
    token = oidc_issuer.sign_token(aud=instance_audience, sub="client-id@clients")

    # When
    result = exchange_oidc_token(token, organisation_id=organisation.id)

    # Then
    access_token_claims = decode_access_token(result.access_token)
    assert access_token_claims["trust_relationship_id"] == trust_relationship.id


def test_exchange_oidc_token__unknown_issuer__raises_no_match(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        iss="https://other.example.com",
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(NoMatchingTrustRelationshipError):
        exchange_oidc_token(
            token, organisation_id=github_trust_relationship.organisation_id
        )
    assert log.has("token.rejected", reason="unknown_issuer")


def test_exchange_oidc_token__expired_token__raises_invalid(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        expires_in_seconds=-60,
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(InvalidTokenError):
        exchange_oidc_token(
            token, organisation_id=github_trust_relationship.organisation_id
        )
    assert log.has("token.rejected", reason="verification_failed")


def test_exchange_oidc_token__wrong_signing_key__raises_invalid(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given: a token signed by an impostor with the same issuer and key id
    impostor = OIDCIssuerStub("https://token.actions.githubusercontent.com")
    token = impostor.sign_token(
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(InvalidTokenError):
        exchange_oidc_token(
            token, organisation_id=github_trust_relationship.organisation_id
        )
    assert log.has("token.rejected", reason="verification_failed")


def test_exchange_oidc_token__malformed_token__raises_invalid(
    github_trust_relationship: TrustRelationship,
    log: StructuredLogCapture,
) -> None:
    # Given
    token = "not-a-jwt"

    # When / Then
    with pytest.raises(InvalidTokenError):
        exchange_oidc_token(
            token, organisation_id=github_trust_relationship.organisation_id
        )
    assert log.has("token.rejected", reason="malformed")


def test_exchange_oidc_token__symmetric_algorithm__raises_invalid(
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given
    token = jwt.encode(
        {
            "iss": "https://token.actions.githubusercontent.com",
            "aud": instance_audience,
            "repository": "Flagsmith/flagsmith",
        },
        "some-secret",
        algorithm="HS256",
    )

    # When / Then
    with pytest.raises(InvalidTokenError):
        exchange_oidc_token(
            token, organisation_id=github_trust_relationship.organisation_id
        )
    assert log.has("token.rejected", reason="disallowed_algorithm")


def test_exchange_oidc_token__unknown_signing_key_id__raises_invalid(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given
    # a token whose key id is absent from the issuer's JWKS
    impostor = OIDCIssuerStub("https://token.actions.githubusercontent.com")
    impostor.KEY_ID = "unknown-key"
    token = impostor.sign_token(
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(InvalidTokenError):
        exchange_oidc_token(
            token, organisation_id=github_trust_relationship.organisation_id
        )
    assert log.has("token.rejected", reason="signing_key_not_found")


# Legacy exchanges, which don't name an organisation


def test_exchange_oidc_token__legacy_matching_token__returns_access_token(
    oidc_issuer: OIDCIssuerStub,
    legacy_github_trust_relationship: TrustRelationship,
    log: StructuredLogCapture,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud="https://github.com/Flagsmith",
        sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        repository="Flagsmith/flagsmith",
    )

    # When
    result = exchange_oidc_token(token)

    # Then
    access_token_claims = decode_access_token(result.access_token)
    assert (
        access_token_claims["trust_relationship_id"]
        == legacy_github_trust_relationship.id
    )
    assert log.has(
        "token.exchanged",
        organisation__id=legacy_github_trust_relationship.organisation_id,
        trust_relationship__id=legacy_github_trust_relationship.id,
        legacy=True,
    )


def test_exchange_oidc_token__legacy_trust_relationship_without_audience__raises_no_match(
    oidc_issuer: OIDCIssuerStub,
    github_trust_relationship: TrustRelationship,
    instance_audience: str,
    log: StructuredLogCapture,
) -> None:
    # Given: a token for a new trust relationship, from a workflow that
    # doesn't name the organisation
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(NoMatchingTrustRelationshipError):
        exchange_oidc_token(token)
    assert log.has("token.rejected", reason="unknown_issuer", organisation__id=None)


def test_exchange_oidc_token__legacy_audience_mismatch__raises_no_match(
    oidc_issuer: OIDCIssuerStub,
    legacy_github_trust_relationship: TrustRelationship,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud="https://github.com/SomeoneElse",
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(NoMatchingTrustRelationshipError):
        exchange_oidc_token(token)


def test_exchange_oidc_token__legacy_multi_audience_token_matching_multiple__raises_invalid(
    oidc_issuer: OIDCIssuerStub,
    legacy_github_trust_relationship: TrustRelationship,
    organisation: Organisation,
    log: StructuredLogCapture,
) -> None:
    # Given: a second legacy trust relationship under a different audience,
    # and a token listing both audiences
    other = create_trust_relationship(
        organisation_id=organisation.id,
        name="GitHub Actions (CI)",
        issuer="https://token.actions.githubusercontent.com",
        is_admin=True,
        claim_rules=[{"claim": "repository", "values": ["Flagsmith/*"]}],
    )
    other.audience = "flagsmith-ci"
    other.save()
    token = oidc_issuer.sign_token(
        aud=["https://github.com/Flagsmith", "flagsmith-ci"],
        repository="Flagsmith/flagsmith",
    )

    # When / Then
    with pytest.raises(InvalidTokenError):
        exchange_oidc_token(token)
    assert log.has("token.rejected", reason="ambiguous")
