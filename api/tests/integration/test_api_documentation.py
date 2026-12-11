import pytest
from django.test import Client


def test_api_documentation_specification__json_format_requested__loads_successfully(
    client: Client,
) -> None:
    # Given / When
    # Request JSON format via Accept header (drf-spectacular defaults to YAML).
    response = client.get("/api/v1/swagger.json", HTTP_ACCEPT="application/json")

    # Then
    assert response.status_code == 200
    assert response.json()["info"]["title"] == "Flagsmith API"


@pytest.mark.parametrize(
    "path, item_schema_name",
    [
        ("/api/v1/organisations/{id}/projects/", "ProjectList"),
        ("/api/v1/projects/{id}/environments/", "EnvironmentSerializerLight"),
        (
            "/api/v1/projects/{project_pk}/features/{feature_pk}/code-references/",
            "FeatureFlagCodeReferencesRepositorySummary",
        ),
        (
            "/api/v1/projects/{project_pk}/features/{id}/evaluation-data/",
            "FeatureEvaluationData",
        ),
    ],
)
def test_api_documentation_specification__endpoint_returns_a_list__documents_array_response(
    client: Client,
    path: str,
    item_schema_name: str,
) -> None:
    # Given / When
    response = client.get("/api/v1/swagger.json", HTTP_ACCEPT="application/json")

    # Then
    assert response.status_code == 200
    operation = response.json()["paths"][path]["get"]
    assert operation["responses"]["200"]["content"]["application/json"]["schema"] == {
        "type": "array",
        "items": {"$ref": f"#/components/schemas/{item_schema_name}"},
    }
