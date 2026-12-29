import json
from unittest.mock import ANY, MagicMock

import pytest
from django.urls import reverse
from pytest_django.fixtures import DjangoAssertNumQueries
from pytest_lazy_fixtures import lf as lazy_fixture
from rest_framework import status
from rest_framework.test import APIClient

from environments.models import StoredEnvironmentDocument
from tests.integration.helpers import (
    get_env_feature_states_list_with_api,
    get_feature_segement_list_with_api,
)


@pytest.mark.parametrize(
    "client",
    [lazy_fixture("admin_master_api_key_client"), lazy_fixture("admin_client")],
)
def test_clone_environment__feature_states_with_value__clones_values(  # type: ignore[no-untyped-def]
    client: APIClient,
    project: int,
    environment: int,
    environment_api_key: str,
    feature: int,
):
    # Given / When
    # Then
    # Firstly, let's update feature state value of the source environment
    # fetch the feature state id to update
    feature_state = get_env_feature_states_list_with_api(
        client, {"environment": environment, "feature": feature}
    )["results"][0]["id"]

    fs_update_url = reverse(
        "api-v1:features:featurestates-detail", args=[feature_state]
    )
    data = {
        "id": feature_state,
        "feature_state_value": "new_value",
        "enabled": False,
        "feature": feature,
        "environment": environment,
        "identity": None,
        "feature_segment": None,
    }
    # Update the feature state
    client.put(fs_update_url, data=json.dumps(data), content_type="application/json")

    # Now, clone the environment
    env_name = "Cloned env"
    url = reverse("api-v1:environments:environment-clone", args=[environment_api_key])
    res = client.post(url, {"name": env_name, "clone_feature_states_async": False})

    # Then, check that the clone was successful
    assert res.status_code == status.HTTP_200_OK

    # And check that the write only field wasn't returned
    assert "clone_feature_states_async" not in res.json()

    # Now, fetch the feature states of the source environment
    source_env_feature_states = get_env_feature_states_list_with_api(
        client, {"environment": environment}
    )

    # Now, fetch the feature states of the clone environment
    clone_env_feature_states = get_env_feature_states_list_with_api(
        client, {"environment": res.json()["id"]}
    )

    # Finally, compare the responses
    assert source_env_feature_states["count"] == 1
    assert (
        source_env_feature_states["results"][0]["id"]
        != clone_env_feature_states["results"][0]["id"]
    )
    assert (
        source_env_feature_states["results"][0]["environment"]
        != clone_env_feature_states["results"][0]["environment"]
    )

    assert (
        source_env_feature_states["results"][0]["feature_state_value"]
        == clone_env_feature_states["results"][0]["feature_state_value"]
    )
    assert (
        source_env_feature_states["results"][0]["enabled"]
        == clone_env_feature_states["results"][0]["enabled"]
    )


def test_clone_environment__current_user__gets_admin_permission(  # type: ignore[no-untyped-def]
    admin_user, admin_client, environment, environment_api_key
):
    # Given / When
    # Then
    # Firstly, let's create the clone of the environment
    env_name = "Cloned env"
    url = reverse("api-v1:environments:environment-clone", args=[environment_api_key])
    res = admin_client.post(url, {"name": env_name})
    clone_env_api_key = res.json()["api_key"]

    # Now, fetch the permission of the newly creatd environment
    perm_url = reverse(
        "api-v1:environments:environment-user-permissions-list",
        args=[clone_env_api_key],
    )
    response = admin_client.get(perm_url)

    # Then, assert that current user is admin
    assert response.json()[0]["admin"] is True


def test_clone_environment__feature_segment_exists__clones_feature_segment(  # type: ignore[no-untyped-def]
    admin_client: APIClient,
    environment: int,
    environment_api_key: str,
    feature: int,
    feature_segment: int,
    segment_featurestate: int,
):
    # Given / When
    # Then
    # Firstly, let's clone the environment
    env_name = "Cloned env"
    url = reverse("api-v1:environments:environment-clone", args=[environment_api_key])
    response = admin_client.post(url, {"name": env_name})

    clone_env_id = response.json()["id"]

    # Then, let's fetch feature_segment list of the clone environment
    base_url = reverse("api-v1:features:feature-segment-list")
    url = f"{base_url}?environment={clone_env_id}&feature={feature}"

    response = admin_client.get(url)
    json_response = response.json()

    # Finally, verify the structure of feature_segment
    assert json_response["count"] == 1
    assert json_response["results"][0]["environment"] == clone_env_id
    assert json_response["results"][0]["id"] != feature_segment


def test_clone_environment__segment_overrides_exist__clones_segment_overrides(  # type: ignore[no-untyped-def]
    admin_client, environment, environment_api_key, feature, feature_segment, segment
):
    # Given / When
    # Then
    # Firstly, let's override the segment in source environment
    create_url = reverse("api-v1:features:featurestates-list")
    data = {
        "feature_state_value": {
            "type": "unicode",
            "boolean_value": None,
            "integer_value": None,
            "string_value": "dumb",
        },
        "multivariate_feature_state_values": [],
        "enabled": False,
        "feature": feature,
        "environment": environment,
        "identity": None,
        "feature_segment": feature_segment,
    }
    seg_override_response = admin_client.post(
        create_url, data=json.dumps(data), content_type="application/json"
    )
    # Make sure that override was a success
    assert seg_override_response.status_code == status.HTTP_201_CREATED

    # Now, clone the environment
    env_name = "Cloned env"
    url = reverse("api-v1:environments:environment-clone", args=[environment_api_key])
    res = admin_client.post(url, {"name": env_name})

    clone_env_id = res.json()["id"]

    # Then, fetch the feature state of source environment
    source_env_feature_states = get_env_feature_states_list_with_api(
        admin_client,
        {
            "environment": environment,
            "feature": feature,
            "feature_segment": feature_segment,
        },
    )
    source_feature_segment_id = source_env_feature_states["results"][0][
        "feature_segment"
    ]

    # (fetch the feature segment id to filter feature states)
    clone_feature_segment_id = get_feature_segement_list_with_api(
        admin_client,
        {"environment": res.json()["id"], "feature": feature, "segment": segment},
    )["results"][0]["id"]

    # Then, fetch the feature state of clone environment
    clone_env_feature_states = get_env_feature_states_list_with_api(
        admin_client,
        {
            "environment": clone_env_id,
            "feature": feature,
            "feature_segment": clone_feature_segment_id,
        },
    )

    assert source_env_feature_states["count"] == 1
    assert (
        source_env_feature_states["results"][0]["id"]
        != clone_env_feature_states["results"][0]["id"]
    )
    assert (
        source_env_feature_states["results"][0]["environment"]
        != clone_env_feature_states["results"][0]["environment"]
    )
    assert (
        source_env_feature_states["results"][0]["feature_state_value"]
        == clone_env_feature_states["results"][0]["feature_state_value"]
    )
    assert (
        source_env_feature_states["results"][0]["enabled"]
        == clone_env_feature_states["results"][0]["enabled"]
    )
    assert (
        clone_env_feature_states["results"][0]["feature_segment"]
        == clone_feature_segment_id
    )
    assert clone_feature_segment_id != source_feature_segment_id


def test_get_environment_document__persistent_cache__returns_200_with_single_query(
    persistent_environment_document_cache: MagicMock,
    environment: int,
    environment_api_key: str,
    feature: int,
    server_side_sdk_client: APIClient,
    django_assert_num_queries: DjangoAssertNumQueries,
) -> None:
    # Given
    url = reverse("api-v1:environment-document")

    # When
    with django_assert_num_queries(1):
        # We still expect 1 query for authentication
        response = server_side_sdk_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK


def test_get_environment_document__flags_overridden__matches_stored_document(
    admin_client: APIClient,
    environment: int,
    environment_api_key: str,
    mv_option_50_percent: int,
    segment_featurestate: int,
    identity_featurestate: int,
    server_side_sdk_client: APIClient,
) -> None:
    # Given
    update_response = admin_client.patch(
        reverse("api-v1:environments:environment-detail", args=[environment_api_key]),
        data={"use_identity_overrides_in_local_eval": True},
        format="json",
    )
    assert update_response.status_code == status.HTTP_200_OK

    # When
    response = server_side_sdk_client.get(reverse("api-v1:environment-document"))

    # Then
    assert response.status_code == status.HTTP_200_OK
    expected_document = response.json()
    [identity_override] = expected_document["identity_overrides"]
    identity_override["identity_uuid"] = ANY
    stored_document = StoredEnvironmentDocument.objects.get(api_key=environment_api_key)
    assert stored_document.document == expected_document
