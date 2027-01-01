from typing import Any

import pytest
import responses as responses_lib

from trust_relationships.constants import DISCOVERY_TIMEOUT_SECONDS
from trust_relationships.exceptions import InvalidTokenError
from trust_relationships.oidc import (
    get_claim_rules_error,
    get_jwks_client,
    match_claim_rules,
)
from trust_relationships.types import ClaimRule


@pytest.mark.parametrize(
    "claims, claim_rules, expected",
    [
        pytest.param({}, [], True, id="no-rules-always-match"),
        pytest.param(
            {"repository": "Flagsmith/flagsmith"},
            [{"claim": "repository", "values": ["Flagsmith/flagsmith"]}],
            True,
            id="exact-match",
        ),
        pytest.param(
            {"repository": "Flagsmith/flagsmith"},
            [{"claim": "repository", "values": ["Flagsmith/*"]}],
            True,
            id="glob-match",
        ),
        pytest.param(
            {"repository": "Flagsmith/flagsmith"},
            [{"claim": "repository", "values": ["SomeoneElse/*", "Flagsmith/*"]}],
            True,
            id="any-value-matches",
        ),
        pytest.param(
            {"repository": "SomeoneElse/repo"},
            [{"claim": "repository", "values": ["Flagsmith/*"]}],
            False,
            id="value-mismatch",
        ),
        pytest.param(
            {},
            [{"claim": "repository", "values": ["Flagsmith/*"]}],
            False,
            id="missing-claim",
        ),
        pytest.param(
            {"repository": "Flagsmith/flagsmith", "environment": "staging"},
            [
                {"claim": "repository", "values": ["Flagsmith/*"]},
                {"claim": "environment", "values": ["production"]},
            ],
            False,
            id="all-rules-must-match",
        ),
        pytest.param(
            {"groups": ["deployers", "admins"]},
            [{"claim": "groups", "values": ["deployers"]}],
            True,
            id="list-claim-any-element",
        ),
        pytest.param(
            {"run_attempt": 1},
            [{"claim": "run_attempt", "values": ["1"]}],
            True,
            id="non-string-claim-stringified",
        ),
    ],
)
def test_match_claim_rules__various_rules__returns_expected(
    claims: dict[str, Any],
    claim_rules: list[ClaimRule],
    expected: bool,
) -> None:
    # Given / When
    result = match_claim_rules(claims, claim_rules)

    # Then
    assert result is expected


def test_get_jwks_client__valid_discovery__applies_discovery_timeout(
    responses: responses_lib.RequestsMock,
) -> None:
    # Given
    issuer = "https://timeout.example.com"
    responses.add(
        responses_lib.GET,
        f"{issuer}/.well-known/openid-configuration",
        json={"jwks_uri": f"{issuer}/.well-known/jwks"},
    )

    # When
    client = get_jwks_client(issuer)

    # Then: PyJWKClient would otherwise fetch keys on its own 30s default
    assert client.timeout == DISCOVERY_TIMEOUT_SECONDS


def test_get_jwks_client__discovery_error__raises_invalid(
    responses: responses_lib.RequestsMock,
) -> None:
    # Given
    issuer = "https://broken.example.com"
    responses.add(
        responses_lib.GET,
        f"{issuer}/.well-known/openid-configuration",
        status=500,
    )

    # When / Then
    with pytest.raises(InvalidTokenError):
        get_jwks_client(issuer)


def test_get_jwks_client__missing_jwks_uri__raises_invalid(
    responses: responses_lib.RequestsMock,
) -> None:
    # Given
    issuer = "https://incomplete.example.com"
    responses.add(
        responses_lib.GET,
        f"{issuer}/.well-known/openid-configuration",
        json={"issuer": issuer},
    )

    # When / Then
    with pytest.raises(InvalidTokenError):
        get_jwks_client(issuer)


def test_get_jwks_client__non_https_jwks_uri__raises_invalid(
    responses: responses_lib.RequestsMock,
) -> None:
    # Given
    issuer = "https://sneaky.example.com"
    responses.add(
        responses_lib.GET,
        f"{issuer}/.well-known/openid-configuration",
        json={"jwks_uri": "http://sneaky.example.com/jwks"},
    )

    # When / Then
    with pytest.raises(InvalidTokenError):
        get_jwks_client(issuer)


GITHUB_ISSUER = "https://token.actions.githubusercontent.com"


@pytest.mark.parametrize(
    "issuer, claim_rules",
    [
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository_id", "values": ["123456"]}],
            id="github-repository-id",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository_owner_id", "values": ["654321"]}],
            id="github-repository-owner-id",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository_owner", "values": ["Flagsmith", "Acme"]}],
            id="github-repository-owner",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository", "values": ["Flagsmith/flagsmith"]}],
            id="github-repository",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository", "values": ["Flagsmith/*"]}],
            id="github-repository-wildcard-name",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [
                {"claim": "repository_id", "values": ["123456"]},
                {"claim": "workflow_ref", "values": ["*/deploy.yml@*"]},
            ],
            id="github-binding-plus-wildcard-rule",
        ),
        pytest.param(
            "https://gitlab.com",
            [{"claim": "project_id", "values": ["123", "456"]}],
            id="other-issuer-exact-rule",
        ),
        pytest.param(
            "https://gitlab.com",
            [
                {"claim": "project_id", "values": ["123"]},
                {"claim": "ref", "values": ["*"]},
            ],
            id="other-issuer-exact-plus-wildcard-rule",
        ),
    ],
)
def test_get_claim_rules_error__bound_rules__returns_none(
    issuer: str,
    claim_rules: list[ClaimRule],
) -> None:
    # Given / When
    error = get_claim_rules_error(issuer, claim_rules)

    # Then
    assert error is None


@pytest.mark.parametrize(
    "issuer, claim_rules, expected_error_prefix",
    [
        pytest.param(GITHUB_ISSUER, [], "At least one", id="github-no-rules"),
        pytest.param("https://gitlab.com", [], "At least one", id="other-no-rules"),
        pytest.param(
            "https://gitlab.com",
            [{"claim": "project_path", "values": ["flagsmith/flagsmith", "**"]}],
            "At least one claim rule must match exact values",
            id="other-issuer-one-wildcard-value",
        ),
        pytest.param(
            "https://gitlab.com",
            [{"claim": "sub", "values": ["?*"]}],
            "At least one claim rule must match exact values",
            id="other-issuer-question-mark-star",
        ),
        pytest.param(
            "https://gitlab.com",
            [{"claim": "sub", "values": ["[!x]*"]}],
            "At least one claim rule must match exact values",
            id="other-issuer-negated-character-class",
        ),
        pytest.param(
            "https://gitlab.com",
            [{"claim": "project_path", "values": ["flagsmith/*"]}],
            "At least one claim rule must match exact values",
            id="other-issuer-wildcard-name",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "environment", "values": ["production"]}],
            "GitHub Actions",
            id="github-no-binding-claim",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository", "values": ["*/flagsmith"]}],
            "GitHub Actions",
            id="github-repository-wildcard-owner",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository", "values": ["Flagsmith/flagsmith", "Flag?mith/x"]}],
            "GitHub Actions",
            id="github-repository-one-wildcard-owner",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository", "values": ["flagsmith"]}],
            "GitHub Actions",
            id="github-repository-without-owner",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository_id", "values": ["1234*"]}],
            "GitHub Actions",
            id="github-repository-id-wildcard",
        ),
        pytest.param(
            GITHUB_ISSUER,
            [{"claim": "repository_owner", "values": ["[FA]lagsmith"]}],
            "GitHub Actions",
            id="github-repository-owner-character-class",
        ),
    ],
)
def test_get_claim_rules_error__unbound_rules__returns_error(
    issuer: str,
    claim_rules: list[ClaimRule],
    expected_error_prefix: str,
) -> None:
    # Given / When
    error = get_claim_rules_error(issuer, claim_rules)

    # Then
    assert error is not None
    assert error.startswith(expected_error_prefix)
