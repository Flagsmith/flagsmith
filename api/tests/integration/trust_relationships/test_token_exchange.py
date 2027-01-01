from rest_framework import status
from rest_framework.test import APIClient

from tests.test_helpers import OIDCIssuerStub
from trust_relationships.models import TrustRelationship


def test_token_exchange__matching_token__returns_usable_access_token(
    machine_client: APIClient,
    organisation: int,
    trust_relationship: int,
    oidc_issuer: OIDCIssuerStub,
    instance_audience: str,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        repository="Flagsmith/flagsmith",
    )

    # When
    response = machine_client.post(
        "/api/v1/auth/oidc/token/",
        data={"token": token, "organisation": organisation},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    response_json = response.json()
    assert response_json["token_type"] == "Bearer"
    assert response_json["expires_in"] == 3600

    # And the minted token authenticates against the Management API
    machine_client.credentials(
        HTTP_AUTHORIZATION=f"Bearer {response_json['access_token']}"
    )
    organisations_response = machine_client.get("/api/v1/organisations/")
    assert organisations_response.status_code == status.HTTP_200_OK
    assert organisations_response.json()["results"][0]["id"] == organisation


def test_token_exchange__deleted_trust_relationship__access_token_rejected(
    machine_client: APIClient,
    admin_client: APIClient,
    organisation: int,
    trust_relationship: int,
    oidc_issuer: OIDCIssuerStub,
    instance_audience: str,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        repository="Flagsmith/flagsmith",
    )
    access_token = machine_client.post(
        "/api/v1/auth/oidc/token/",
        data={"token": token, "organisation": organisation},
        format="json",
    ).json()["access_token"]
    admin_client.delete(
        f"/api/v1/organisations/{organisation}"
        f"/trust-relationships/{trust_relationship}/"
    )

    # When
    machine_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
    response = machine_client.get("/api/v1/organisations/")

    # Then
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_token_exchange__minted_token__cannot_manage_machine_credentials(
    machine_client: APIClient,
    organisation: int,
    trust_relationship: int,
    oidc_issuer: OIDCIssuerStub,
    instance_audience: str,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        repository="Flagsmith/flagsmith",
    )
    access_token = machine_client.post(
        "/api/v1/auth/oidc/token/",
        data={"token": token, "organisation": organisation},
        format="json",
    ).json()["access_token"]
    machine_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")

    # When
    master_api_keys_response = machine_client.post(
        f"/api/v1/organisations/{organisation}/master-api-keys/",
        data={"name": "sneaky", "organisation": organisation},
    )
    trust_relationships_response = machine_client.get(
        f"/api/v1/organisations/{organisation}/trust-relationships/"
    )

    # Then
    assert master_api_keys_response.status_code == status.HTTP_401_UNAUTHORIZED
    assert trust_relationships_response.status_code == status.HTTP_401_UNAUTHORIZED


def test_token_exchange__no_matching_trust_relationship__returns_401(
    machine_client: APIClient,
    organisation: int,
    trust_relationship: int,
    oidc_issuer: OIDCIssuerStub,
    instance_audience: str,
) -> None:
    # Given
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        sub="repo:SomeoneElse/repo:ref:refs/heads/main",
        repository="SomeoneElse/repo",
    )

    # When
    response = machine_client.post(
        "/api/v1/auth/oidc/token/",
        data={"token": token, "organisation": organisation},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_token_exchange__token_matching_multiple__returns_401(
    machine_client: APIClient,
    admin_client: APIClient,
    organisation: int,
    trust_relationship: int,
    oidc_issuer: OIDCIssuerStub,
    instance_audience: str,
) -> None:
    # Given: a second trust relationship whose rules the token also matches
    create_response = admin_client.post(
        f"/api/v1/organisations/{organisation}/trust-relationships/",
        data={
            "name": "GitHub Actions (CI)",
            "issuer": "https://token.actions.githubusercontent.com",
            "claim_rules": [{"claim": "repository_owner", "values": ["Flagsmith"]}],
            "is_admin": True,
        },
        format="json",
    )
    assert create_response.status_code == status.HTTP_201_CREATED
    token = oidc_issuer.sign_token(
        aud=instance_audience,
        sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        repository="Flagsmith/flagsmith",
        repository_owner="Flagsmith",
    )

    # When
    response = machine_client.post(
        "/api/v1/auth/oidc/token/",
        data={"token": token, "organisation": organisation},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert response.json()["detail"] == "Token matches multiple trust relationships."


def test_token_exchange__github_default_audience__returns_401(
    machine_client: APIClient,
    organisation: int,
    trust_relationship: int,
    oidc_issuer: OIDCIssuerStub,
    instance_audience: str,
) -> None:
    # Given: a token for GitHub's default audience, as other services receive
    token = oidc_issuer.sign_token(
        aud="https://github.com/Flagsmith",
        sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        repository="Flagsmith/flagsmith",
    )

    # When
    response = machine_client.post(
        "/api/v1/auth/oidc/token/",
        data={"token": token, "organisation": organisation},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert response.json()["detail"] == (
        "Token audience must be 'https://flagsmith.example.com'."
    )


def test_token_exchange__legacy_without_organisation__returns_access_token(
    machine_client: APIClient,
    organisation: int,
    trust_relationship: int,
    oidc_issuer: OIDCIssuerStub,
) -> None:
    # Given: a trust relationship created before exchanges named an
    # organisation, and a workflow that hasn't been updated
    TrustRelationship.objects.filter(id=trust_relationship).update(
        audience="https://github.com/Flagsmith"
    )
    token = oidc_issuer.sign_token(
        aud="https://github.com/Flagsmith",
        sub="repo:Flagsmith/flagsmith:ref:refs/heads/main",
        repository="Flagsmith/flagsmith",
    )

    # When
    response = machine_client.post(
        "/api/v1/auth/oidc/token/", data={"token": token}, format="json"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK


def test_token_exchange__missing_token__returns_400(
    machine_client: APIClient,
) -> None:
    # Given / When
    response = machine_client.post("/api/v1/auth/oidc/token/", data={}, format="json")

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
