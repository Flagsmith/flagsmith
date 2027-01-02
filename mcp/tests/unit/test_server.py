import json
import os
from importlib import resources

import openapi_pydantic as openapi
import pytest
from fastmcp import Client
from mcp.types import ToolAnnotations
from pyfakefs.fake_filesystem import FakeFilesystem
from pytest_mock import MockerFixture
from respx import MockRouter

from flagsmith_mcp import config, constants, server
from flagsmith_mcp.middleware import ClientInfoSessionMiddleware, RootRouterMiddleware


def test_bundled_openapi_spec__experiment_lifecycle__exposes_mcp_operations() -> None:
    # Given
    spec = json.loads(
        resources.files("flagsmith_mcp")
        .joinpath(constants.OPENAPI_SPEC_FILENAME)
        .read_text()
    )
    path = "/api/v1/environments/{environment_api_key}/experiments/{experiment_id}/"

    # When
    start = spec["paths"][f"{path}start/"]["post"]

    # Then
    assert start["operationId"] == "start_experiment"
    assert start["tags"] == ["mcp"]
    assert "requestBody" not in start
    complete_path = f"{path}complete/"
    complete = spec["paths"][complete_path]["post"]
    assert complete["operationId"] == "complete_experiment"
    assert complete["tags"] == ["mcp"]
    assert complete["requestBody"]["content"]["application/json"]["schema"] == {
        "$ref": "#/components/schemas/ExperimentRolloutDecision"
    }
    rollout_decision = spec["components"]["schemas"]["ExperimentRolloutDecision"]
    assert rollout_decision["properties"].keys() == {
        "rollout_decision",
        "rollout_variant",
    }
    assert rollout_decision["required"] == ["rollout_decision"]


async def test_create_server__bundled_experiment_lifecycle__exposes_tools() -> None:
    # When
    async with Client(transport=server.create_server(config.Settings())) as client:
        tool_names = {tool.name for tool in await client.list_tools()}

    # Then
    assert {"start_experiment", "complete_experiment"} <= tool_names


@pytest.mark.parametrize(
    "method, expected",
    [
        (
            "get",
            ToolAnnotations(
                readOnlyHint=True,
                destructiveHint=False,
                idempotentHint=True,
            ),
        ),
        (
            "head",
            ToolAnnotations(
                readOnlyHint=True,
                destructiveHint=False,
                idempotentHint=True,
            ),
        ),
        (
            "delete",
            ToolAnnotations(
                readOnlyHint=False,
                destructiveHint=True,
                idempotentHint=True,
            ),
        ),
        (
            "put",
            ToolAnnotations(
                readOnlyHint=False,
                destructiveHint=False,
                idempotentHint=True,
            ),
        ),
        (
            "patch",
            ToolAnnotations(
                readOnlyHint=False,
                destructiveHint=False,
                idempotentHint=True,
            ),
        ),
        (
            "post",
            ToolAnnotations(
                readOnlyHint=False,
                destructiveHint=False,
                idempotentHint=False,
            ),
        ),
    ],
)
async def test_create_server__mcp_route__annotates_tool_per_method(
    fs: FakeFilesystem,
    method: str,
    expected: ToolAnnotations,
) -> None:
    # Given a spec with a single mcp-tagged route using the parametrised method
    operation = openapi.Operation(
        operationId="op",
        tags=["mcp"],
        responses={"200": openapi.Response(description="OK")},
    )
    spec = openapi.OpenAPI(
        info=openapi.Info(title="Flagsmith API", version="1.0.0"),
        paths={"/things/": openapi.PathItem.model_validate({method: operation})},
    )
    path = resources.files("flagsmith_mcp").joinpath(constants.OPENAPI_SPEC_FILENAME)
    fs.create_file(str(path), contents=spec.model_dump_json())

    # When
    async with Client(transport=server.create_server(config.Settings())) as client:
        tools = {tool.name: tool for tool in await client.list_tools()}

    # Then the tool is annotated according to the HTTP method's semantics
    assert tools["op"].annotations == expected


async def test_create_server__untagged_route__excluded_from_tools(
    fs: FakeFilesystem,
) -> None:
    # Given a spec with one mcp-tagged route and one untagged route
    spec = openapi.OpenAPI(
        info=openapi.Info(title="Flagsmith API", version="1.0.0"),
        paths={
            "/tagged/": openapi.PathItem(
                get=openapi.Operation(
                    operationId="tagged",
                    tags=["mcp"],
                    responses={"200": openapi.Response(description="OK")},
                )
            ),
            "/untagged/": openapi.PathItem(
                get=openapi.Operation(
                    operationId="untagged",
                    responses={"200": openapi.Response(description="OK")},
                )
            ),
        },
    )
    path = resources.files("flagsmith_mcp").joinpath(constants.OPENAPI_SPEC_FILENAME)
    fs.create_file(str(path), contents=spec.model_dump_json())

    # When
    async with Client(transport=server.create_server(config.Settings())) as client:
        names = {tool.name for tool in await client.list_tools()}

    # Then only the mcp-tagged route is exposed as a tool
    assert names == {"tagged"}


async def test_list_project_tags__bundled_tool__returns_tag_labels_read_only(
    respx_mock: MockRouter,
) -> None:
    # Given
    tags = {
        "count": 1,
        "next": None,
        "previous": None,
        "results": [{"id": 7, "label": "stale", "color": "#ff0000"}],
    }
    list_tags = respx_mock.get(
        "https://api.flagsmith.com/api/v1/projects/1/tags/"
    ).respond(200, json=tags)

    # When
    async with Client(transport=server.create_server(config.Settings())) as client:
        tools = {tool.name: tool for tool in await client.list_tools()}
        result = await client.call_tool("list_project_tags", {"project_pk": 1})

    # Then
    assert tools["list_project_tags"].annotations.readOnlyHint is True
    assert list_tags.called
    assert result.structured_content == tags


def test_run__configured_transport__runs_server_with_it(
    mocker: MockerFixture,
) -> None:
    # Given
    mocker.patch.dict(
        os.environ,
        {"TRANSPORT": "stdio", "FLAGSMITH_API_TOKEN": "ser.secret"},
        clear=True,
    )
    create_server_mock = mocker.patch.object(server, "create_server", autospec=True)
    setup_telemetry_mock = mocker.patch.object(server, "setup_telemetry", autospec=True)

    # When
    server.run()

    # Then
    setup_telemetry_mock.assert_called_once()
    create_server_mock.return_value.run.assert_called_once_with(
        transport="stdio", show_banner=False
    )


def test_run__metrics_port_unset__metrics_server_not_started(
    mocker: MockerFixture,
) -> None:
    # Given
    mocker.patch.dict(os.environ, {}, clear=True)
    mocker.patch.object(server, "create_server", autospec=True)
    mocker.patch.object(server, "setup_telemetry", autospec=True)
    start_http_server_mock = mocker.patch.object(
        server, "start_http_server", autospec=True
    )

    # When
    server.run()

    # Then
    start_http_server_mock.assert_not_called()


def test_run__metrics_port_set__metrics_server_started_with_it(
    mocker: MockerFixture,
) -> None:
    # Given
    mocker.patch.dict(os.environ, {"METRICS_PORT": "9464"}, clear=True)
    mocker.patch.object(server, "create_server", autospec=True)
    mocker.patch.object(server, "setup_telemetry", autospec=True)
    start_http_server_mock = mocker.patch.object(
        server, "start_http_server", autospec=True
    )

    # When
    server.run()

    # Then
    start_http_server_mock.assert_called_once_with(9464)


def test_run__http_transport__stateless_banner_off_uvicorn_logs_propagated(
    mocker: MockerFixture,
) -> None:
    # Given
    mocker.patch.dict(os.environ, {}, clear=True)
    create_server_mock = mocker.patch.object(server, "create_server", autospec=True)
    mocker.patch.object(server, "setup_telemetry", autospec=True)

    # When
    server.run()

    # Then the server is served statelessly on the streamable HTTP path, with
    # logs propagated and the root router and client info sessions installed
    _, kwargs = create_server_mock.return_value.run.call_args
    assert kwargs["transport"] == "http"
    assert kwargs["show_banner"] is False
    assert kwargs["path"] == constants.STREAMABLE_HTTP_PATH
    assert kwargs["stateless_http"] is True
    assert kwargs["uvicorn_config"] == {"log_config": None}
    assert [middleware.cls for middleware in kwargs["middleware"]] == [
        RootRouterMiddleware,
        ClientInfoSessionMiddleware,
    ]
