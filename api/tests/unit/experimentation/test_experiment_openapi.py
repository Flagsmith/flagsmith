from api.openapi import SchemaGenerator


def test_openapi_schema__experiment_lifecycle__exposed_to_mcp_with_api_request_fields() -> (
    None
):
    # Given
    path = "/api/v1/environments/{environment_api_key}/experiments/{experiment_id}/"

    # When
    schema = SchemaGenerator().get_schema(request=None, public=True)  # type: ignore[no-untyped-call]

    # Then
    operations = schema["paths"]
    start = operations[f"{path}start/"]["post"]
    complete = operations[f"{path}complete/"]["post"]
    assert start["operationId"] == "start_experiment"
    assert start["tags"] == ["mcp"]
    assert "requestBody" not in start
    assert complete["operationId"] == "complete_experiment"
    assert complete["tags"] == ["mcp"]
    assert complete["requestBody"]["content"]["application/json"]["schema"] == {
        "$ref": "#/components/schemas/ExperimentRolloutDecision"
    }
    rollout_decision_schema = schema["components"]["schemas"][
        "ExperimentRolloutDecision"
    ]
    assert rollout_decision_schema["properties"].keys() == {
        "rollout_decision",
        "rollout_variant",
    }
    assert rollout_decision_schema["required"] == ["rollout_decision"]
