from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

import pytest

from environments.identities.models import Identity
from evaluation.services import get_identity_feature_states
from util.mappers.engine import map_identity_to_engine
from util.mappers.sdk import (
    map_environment_to_sdk_document,
    map_sdk_document_to_json,
)

if TYPE_CHECKING:  # pragma: no cover
    from pytest_mock import MockerFixture

    from environments.models import Environment
    from features.models import Feature, FeatureState


@pytest.fixture()
def identity_without_overrides(environment):  # type: ignore[no-untyped-def]
    return Identity.objects.create(
        identifier="test_identity_without_overrides", environment=environment
    )


def test_map_environment_to_sdk_document__with_identity_overrides__returns_expected(
    mocker: "MockerFixture",
    environment: "Environment",
    feature_state: "FeatureState",
    identity: Identity,
    identity_featurestate: "FeatureState",
    identity_without_overrides: Identity,
) -> None:
    # Given
    expected_overridden_value = "some-overridden-value"
    expected_api_key = environment.api_key

    identity_featurestate.feature_state_value.string_value = expected_overridden_value
    identity_featurestate.feature_state_value.save()
    identity_featurestate.enabled = True
    identity_featurestate.save()

    # When
    result = map_environment_to_sdk_document(environment)

    # Then
    assert result == {
        "allow_client_traits": True,
        "api_key": expected_api_key,
        "feature_states": [
            {
                "django_id": feature_state.pk,
                "enabled": False,
                "feature": {
                    "id": feature_state.feature.pk,
                    "name": "Test Feature1",
                    "type": "STANDARD",
                },
                "feature_segment": None,
                "feature_state_value": None,
                "featurestate_uuid": feature_state.uuid,
                "multivariate_feature_state_values": [],
            }
        ],
        "identity_overrides": [
            {
                "composite_key": identity.composite_key,
                "created_date": identity.created_date,
                "django_id": identity.pk,
                "environment_api_key": expected_api_key,
                "identifier": identity.identifier,
                "dashboard_alias": None,
                "identity_features": [
                    {
                        "django_id": identity_featurestate.pk,
                        "enabled": True,
                        "feature": {
                            "id": identity_featurestate.feature.pk,
                            "name": identity_featurestate.feature.name,
                            "type": identity_featurestate.feature.type,
                        },
                        "feature_segment": None,
                        "feature_state_value": expected_overridden_value,
                        "featurestate_uuid": identity_featurestate.uuid,
                        "multivariate_feature_state_values": [],
                    }
                ],
                "identity_traits": [],
                "identity_uuid": mocker.ANY,
            }
        ],
        "hide_disabled_flags": None,
        "hide_sensitive_data": False,
        "id": environment.pk,
        "name": "Test Environment",
        "project": {
            "enable_realtime_updates": False,
            "hide_disabled_flags": False,
            "id": environment.project.pk,
            "name": "Test Project",
            "organisation": {
                "feature_analytics": False,
                "id": environment.project.organisation.pk,
                "name": "Test Org",
                "persist_trait_data": True,
                "stop_serving_flags": False,
            },
            "segments": [],
            "server_key_only_feature_ids": [],
        },
        "updated_at": environment.updated_at,
        "use_identity_composite_key_for_hashing": True,
        "use_identity_overrides_in_local_eval": True,
    }


def test_map_environment_to_sdk_document__identity_overrides_disabled__returns_empty_overrides(
    mocker: "MockerFixture",
    environment: "Environment",
    feature_state: "FeatureState",
    identity: Identity,
    identity_featurestate: "FeatureState",
    identity_without_overrides: Identity,
) -> None:
    # Given
    expected_overridden_value = "some-overridden-value"
    expected_api_key = environment.api_key

    identity_featurestate.feature_state_value.string_value = expected_overridden_value
    identity_featurestate.feature_state_value.save()
    identity_featurestate.enabled = True
    identity_featurestate.save()

    environment.use_identity_overrides_in_local_eval = False
    environment.save()

    # When
    result = map_environment_to_sdk_document(environment)

    # Then
    assert result == {
        "allow_client_traits": True,
        "api_key": expected_api_key,
        "feature_states": [
            {
                "django_id": feature_state.pk,
                "enabled": False,
                "feature": {
                    "id": feature_state.feature.pk,
                    "name": "Test Feature1",
                    "type": "STANDARD",
                },
                "feature_segment": None,
                "feature_state_value": None,
                "featurestate_uuid": feature_state.uuid,
                "multivariate_feature_state_values": [],
            }
        ],
        "identity_overrides": [],
        "hide_disabled_flags": None,
        "hide_sensitive_data": False,
        "id": environment.pk,
        "name": "Test Environment",
        "project": {
            "enable_realtime_updates": False,
            "hide_disabled_flags": False,
            "id": environment.project.pk,
            "name": "Test Project",
            "organisation": {
                "feature_analytics": False,
                "id": environment.project.organisation.pk,
                "name": "Test Org",
                "persist_trait_data": True,
                "stop_serving_flags": False,
            },
            "segments": [],
            "server_key_only_feature_ids": [],
        },
        "updated_at": environment.updated_at,
        "use_identity_composite_key_for_hashing": True,
        "use_identity_overrides_in_local_eval": False,
    }


@pytest.mark.parametrize(
    "allocations, expected_value",
    [
        pytest.param([100], "multivariate option for 30% of users.", id="variant"),
        pytest.param([], "overridden", id="plain"),
    ],
)
def test_map_environment_to_sdk_document__multivariate_override__returns_served_value(
    environment: "Environment",
    identity: Identity,
    multivariate_feature: "Feature",
    allocations: list[int],
    expected_value: str,
) -> None:
    # Given
    override = identity.identity_features.create(
        feature=multivariate_feature, environment=environment
    )
    override.feature_state_value.string_value = "overridden"
    override.feature_state_value.save()
    for allocation in allocations:
        override.multivariate_feature_state_values.create(
            multivariate_feature_option=multivariate_feature.multivariate_options.earliest(
                "id"
            ),
            percentage_allocation=allocation,
        )
    [served] = get_identity_feature_states(identity)

    # When
    result: dict[str, Any] = map_environment_to_sdk_document(environment)

    # Then
    [environment_default] = result["feature_states"]
    [document_override] = result["identity_overrides"][0]["identity_features"]
    assert environment_default["feature_state_value"] == "control"
    assert document_override["feature_state_value"] == expected_value
    assert served.evaluation_result["value"] == expected_value
    assert [
        mv_value["percentage_allocation"]
        for mv_value in document_override["multivariate_feature_state_values"]
    ] == allocations


def test_map_environment_to_sdk_document__system_traits_set__excluded_from_document(
    mocker: "MockerFixture",
    environment: "Environment",
    identity: Identity,
    identity_featurestate: "FeatureState",
) -> None:
    # Given
    engine_identity = map_identity_to_engine(identity, with_traits=False)
    engine_identity.system_traits = {"flagsmith_cohort_2b6d1f5f": True}
    mocker.patch(
        "util.mappers.sdk.map_identity_to_engine",
        return_value=engine_identity,
    )

    # When
    result = map_environment_to_sdk_document(environment)

    # Then
    assert result["identity_overrides"] == [
        engine_identity.model_dump(exclude={"system_traits"})
    ]


def test_map_sdk_document_to_json__identity_overridden__renders_dates_and_ids_as_text(
    environment: "Environment",
    feature: "Feature",
    feature_state: "FeatureState",
    identity: Identity,
    identity_featurestate: "FeatureState",
) -> None:
    # Given
    environment.updated_at = datetime(2026, 1, 2, 3, 4, 5, 123456, tzinfo=timezone.utc)
    identity.created_date = datetime(2026, 1, 2, 3, 4, 5, 654321, tzinfo=timezone.utc)
    identity.save()
    document: dict[str, Any] = map_environment_to_sdk_document(environment)
    [identity_override] = document["identity_overrides"]
    expected_feature = {"id": feature.pk, "name": feature.name, "type": feature.type}

    # When
    result = map_sdk_document_to_json(document)

    # Then
    assert result == {
        **document,
        "updated_at": "2026-01-02T03:04:05.123456+00:00",
        "feature_states": [
            {
                "django_id": feature_state.pk,
                "enabled": False,
                "feature": expected_feature,
                "feature_segment": None,
                "feature_state_value": None,
                "featurestate_uuid": str(feature_state.uuid),
                "multivariate_feature_state_values": [],
            }
        ],
        "identity_overrides": [
            {
                "composite_key": identity.composite_key,
                "created_date": "2026-01-02T03:04:05.654321+00:00",
                "dashboard_alias": None,
                "django_id": identity.pk,
                "environment_api_key": environment.api_key,
                "identifier": identity.identifier,
                "identity_features": [
                    {
                        "django_id": identity_featurestate.pk,
                        "enabled": False,
                        "feature": expected_feature,
                        "feature_segment": None,
                        "feature_state_value": None,
                        "featurestate_uuid": str(identity_featurestate.uuid),
                        "multivariate_feature_state_values": [],
                    }
                ],
                "identity_traits": [],
                "identity_uuid": str(identity_override["identity_uuid"]),
            }
        ],
    }
