from datetime import timedelta
from unittest.mock import MagicMock

import pytest
import shortuuid
from django.utils import timezone
from flag_engine.segments.constants import EQUAL
from freezegun import freeze_time
from pytest_django import DjangoAssertNumQueries
from pytest_django.fixtures import SettingsWrapper
from pytest_lazy_fixtures import lf as lazy_fixture
from pytest_mock import MockerFixture
from task_processor.task_run_method import TaskRunMethod

from api_keys.user import APIKeyUser
from edge_api.identities.models import EdgeIdentity
from environments.models import Environment
from evaluation.services import get_edge_identity_feature_states
from features.models import Feature, FeatureSegment, FeatureState
from features.versioning.tasks import enable_v2_versioning
from features.workflows.core.models import ChangeRequest
from projects.models import Project
from segments.models import Condition, Segment, SegmentRule
from tests.types import EnableFeaturesFixture
from users.models import FFAdminUser
from util.engine_models.features.models import FeatureModel, FeatureStateModel
from util.engine_models.identities.models import IdentityModel
from util.engine_models.identities.traits.models import TraitModel

MATCHING_TRAIT_KEY = "segment-membership"
MATCHING_TRAIT_VALUE = "yes"


def _create_matching_segment(project: Project, name: str) -> Segment:
    """A segment every identity carrying the matching trait belongs to."""
    segment: Segment = Segment.objects.create(name=name, project=project)
    Condition.objects.create(
        rule=SegmentRule.objects.create(segment=segment, type=SegmentRule.ALL_RULE),
        property=MATCHING_TRAIT_KEY,
        operator=EQUAL,
        value=MATCHING_TRAIT_VALUE,
    )
    return segment


def _matching_identity_model(environment_api_key: str) -> IdentityModel:
    return IdentityModel(
        identifier="identity",
        environment_api_key=environment_api_key,
        identity_traits=[
            TraitModel(trait_key=MATCHING_TRAIT_KEY, trait_value=MATCHING_TRAIT_VALUE)
        ],
    )


def test_get_all_feature_states__multiple_segment_overrides__uses_segment_priorities(  # type: ignore[no-untyped-def]
    environment, project, feature, mocker
):
    # Given
    # two segments the identity matches
    segment, another_segment = (
        _create_matching_segment(project, name) for name in ("segment", "another")
    )

    feature_segment_p1 = FeatureSegment.objects.create(
        segment=segment, feature=feature, environment=environment, priority=1
    )
    feature_segment_p2 = FeatureSegment.objects.create(
        segment=another_segment, feature=feature, environment=environment, priority=2
    )

    segment_override_p1 = FeatureState.objects.create(
        feature=feature, environment=environment, feature_segment=feature_segment_p1
    )
    FeatureState.objects.create(
        feature=feature, environment=environment, feature_segment=feature_segment_p2
    )

    edge_identity = EdgeIdentity(_matching_identity_model(environment.api_key))

    # When
    feature_states = get_edge_identity_feature_states(edge_identity)

    # Then
    assert len(feature_states) == 1
    assert feature_states[0].feature_state == segment_override_p1


def test_get_all_feature_states__not_live_change_request__ignores_not_live_states(  # type: ignore[no-untyped-def]
    environment, project, segment, feature, feature_state, admin_user, mocker
):
    # Given
    edge_identity_dynamo_wrapper_mock = mocker.patch(
        "edge_api.identities.models.EdgeIdentity.dynamo_wrapper",
    )
    edge_identity_dynamo_wrapper_mock.get_segment_ids.return_value = []

    change_request = ChangeRequest.objects.create(
        title="Test CR", environment=environment, user=admin_user
    )
    FeatureState.objects.create(
        version=None,
        live_from=feature_state.live_from + timedelta(hours=1),
        feature=feature,
        environment=environment,
        change_request=change_request,
    )

    identity_model = mocker.MagicMock(
        environment_api_key=environment.api_key, identity_features=[]
    )
    edge_identity = EdgeIdentity(identity_model)

    # When
    with freeze_time(timezone.now() + timedelta(hours=2)):
        feature_states = get_edge_identity_feature_states(edge_identity)

    # Then
    assert [evaluated.feature_state for evaluated in feature_states] == [feature_state]


def test_from_identity_document__valid_document__returns_edge_identity(  # type: ignore[no-untyped-def]
):
    # Given
    identifier = "identifier"
    environment_api_key = shortuuid.uuid()

    # When
    edge_identity = EdgeIdentity.from_identity_document(
        {"identifier": identifier, "environment_api_key": environment_api_key}
    )

    # Then
    assert edge_identity.identifier == identifier
    assert edge_identity.identity_uuid
    assert edge_identity.environment_api_key == environment_api_key


@pytest.mark.parametrize(
    "django_id, identity_uuid, expected_id",
    (
        (1, "a35a02f2-fefd-4932-8f5c-e84a0bf542c7", 1),
        (
            None,
            "a35a02f2-fefd-4932-8f5c-e84a0bf542c7",
            "a35a02f2-fefd-4932-8f5c-e84a0bf542c7",
        ),
    ),
)
def test_edge_identity_id__parametrised_ids__returns_expected_id(  # type: ignore[no-untyped-def]
    django_id, identity_uuid, expected_id, mocker
):
    # Given / When
    edge_identity = EdgeIdentity(
        mocker.MagicMock(django_id=django_id, identity_uuid=identity_uuid)
    )

    # Then
    assert edge_identity.id == expected_id


def test_get_feature_state_by_feature_name_or_id__existing_override__returns_feature_state(  # type: ignore[no-untyped-def]
    edge_identity_model,
):
    # Given
    feature_state_model = FeatureStateModel(
        feature=FeatureModel(id=1, name="test_feature", type="STANDARD"),
        enabled=True,
    )
    edge_identity_model.add_feature_override(feature_state_model)

    # When
    found_by_name = edge_identity_model.get_feature_state_by_feature_name_or_id(
        feature_state_model.feature.name
    )
    found_by_id = edge_identity_model.get_feature_state_by_feature_name_or_id(
        feature_state_model.feature.id
    )

    # Then
    assert found_by_name == found_by_id == feature_state_model
    assert (
        edge_identity_model.get_feature_state_by_feature_name_or_id("invalid") is None
    )


def test_get_feature_state_by_featurestate_uuid__existing_override__returns_feature_state(  # type: ignore[no-untyped-def]
    edge_identity_model,
):
    # Given
    feature_state_model = FeatureStateModel(
        feature=FeatureModel(id=1, name="test_feature", type="STANDARD"),
        enabled=True,
    )
    edge_identity_model.add_feature_override(feature_state_model)

    # When
    found_by_feature_state_uuid = (
        edge_identity_model.get_feature_state_by_featurestate_uuid(
            str(feature_state_model.featurestate_uuid)
        )
    )

    # Then
    assert found_by_feature_state_uuid == feature_state_model
    assert edge_identity_model.get_feature_state_by_featurestate_uuid("invalid") is None


def test_remove_feature_override__existing_override__removes_feature_state(  # type: ignore[no-untyped-def]
    edge_identity_model,
):
    # Given
    feature_state_model = FeatureStateModel(
        feature=FeatureModel(id=1, name="test_feature", type="STANDARD"),
        enabled=True,
    )
    edge_identity_model.add_feature_override(feature_state_model)

    # When
    edge_identity_model.remove_feature_override(feature_state_model)

    # Then
    assert (
        edge_identity_model.get_feature_state_by_feature_name_or_id(
            feature_state_model.feature.id
        )
        is None
    )


def test_remove_feature_override__no_matching_override__no_error(  # type: ignore[no-untyped-def]
    edge_identity_model,
):
    # Given
    feature_state_model = FeatureStateModel(
        feature=FeatureModel(id=1, name="test_feature", type="STANDARD"),
        enabled=True,
    )

    # When
    edge_identity_model.remove_feature_override(feature_state_model)

    # Then
    assert (
        edge_identity_model.get_feature_state_by_feature_name_or_id(
            feature_state_model.feature.id
        )
        is None
    )


def test_synchronise_features__empty_feature_list__removes_overrides(  # type: ignore[no-untyped-def]
    mocker, edge_identity_model
):
    # Given
    mock_sync_identity_document_features = mocker.patch(
        "edge_api.identities.models.sync_identity_document_features"
    )

    feature_state_model = FeatureStateModel(
        feature=FeatureModel(id=1, name="test_feature", type="STANDARD"),
        enabled=True,
    )
    edge_identity_model.add_feature_override(feature_state_model)

    # When
    edge_identity_model.synchronise_features([])

    # Then
    assert (
        edge_identity_model.get_feature_state_by_feature_name_or_id(
            feature_state_model.feature.id
        )
        is None
    )
    mock_sync_identity_document_features.delay.assert_called_once_with(
        args=(str(edge_identity_model.identity_uuid),)
    )


def test_synchronise_features__deleted_feature_override_with_same_name__removes_it_by_id(
    mocker: MockerFixture,
    edge_identity_model: EdgeIdentity,
) -> None:
    # Given
    mocker.patch("edge_api.identities.models.sync_identity_document_features")
    deleted_feature_state = FeatureStateModel(
        feature=FeatureModel(id=1, name="f1", type="STANDARD"), enabled=False
    )
    feature_state = FeatureStateModel(
        feature=FeatureModel(id=2, name="f1", type="STANDARD"), enabled=True
    )
    edge_identity_model.add_feature_override(deleted_feature_state)
    edge_identity_model.add_feature_override(feature_state)

    # When
    edge_identity_model.synchronise_features([feature_state.feature.id])

    # Then
    assert list(edge_identity_model.feature_overrides) == [feature_state]


def test_save__no_changes__does_not_generate_audit_records(  # type: ignore[no-untyped-def]
    mocker, edge_identity_model, edge_identity_dynamo_wrapper_mock
):
    # Given
    mocked_generate_audit_log_records = mocker.patch(
        "edge_api.identities.models.generate_audit_log_records"
    )

    user = mocker.MagicMock()

    # When
    edge_identity_model.save(user=user)

    # Then
    edge_identity_dynamo_wrapper_mock.put_item.assert_called_once()
    mocked_generate_audit_log_records.delay.assert_not_called()


@pytest.mark.parametrize(
    "user, user_id, api_key_id",
    [
        (lazy_fixture("api_key_user"), None, lazy_fixture("master_api_key_id")),
        (lazy_fixture("admin_user"), lazy_fixture("admin_user_id"), None),
    ],
)
def test_edge_identity_save_called__feature_override_added__expected_tasks_called(
    mocker: MockerFixture,
    edge_identity_model: EdgeIdentity,
    edge_identity_dynamo_wrapper_mock: MagicMock,
    user: FFAdminUser | APIKeyUser,
    user_id: int | None,
    api_key_id: int | None,
) -> None:
    # Given
    mocked_generate_audit_log_records = mocker.patch(
        "edge_api.identities.models.generate_audit_log_records"
    )
    mocked_update_flagsmith_environments_v2_identity_overrides = mocker.patch(
        "edge_api.identities.models.update_flagsmith_environments_v2_identity_overrides"
    )

    feature_state_model = FeatureStateModel(
        feature=FeatureModel(id=1, name="test_feature", type="STANDARD"),
        enabled=True,
    )
    edge_identity_model.add_feature_override(feature_state_model)

    expected_changes = {
        "feature_overrides": {
            "test_feature": {
                "change_type": "+",
                "new": {
                    **feature_state_model.dict(),
                    "enabled": True,
                    "feature_state_value": None,
                },
            }
        }
    }
    expected_identity_uuid = str(edge_identity_model.identity_uuid)

    # When
    edge_identity_model.save(user=user)

    # Then
    edge_identity_dynamo_wrapper_mock.put_item.assert_called_once()

    mocked_generate_audit_log_records.delay.assert_called_once_with(
        kwargs={
            "environment_api_key": edge_identity_model.environment_api_key,
            "identifier": edge_identity_model.identifier,
            "user_id": user_id,
            "changes": expected_changes,
            "identity_uuid": expected_identity_uuid,
            "master_api_key_id": api_key_id,
        }
    )
    mocked_update_flagsmith_environments_v2_identity_overrides.delay.assert_called_once_with(
        kwargs={
            "environment_api_key": edge_identity_model.environment_api_key,
            "changes": expected_changes,
            "identity_uuid": expected_identity_uuid,
            "identifier": edge_identity_model.identifier,
        }
    )


@pytest.mark.parametrize(
    "user, user_id, api_key_id",
    [
        (lazy_fixture("api_key_user"), None, lazy_fixture("master_api_key_id")),
        (lazy_fixture("admin_user"), lazy_fixture("admin_user_id"), None),
    ],
)
def test_edge_identity_save_called__feature_override_removed__expected_tasks_called(
    mocker: MockerFixture,
    edge_identity_model: EdgeIdentity,
    edge_identity_dynamo_wrapper_mock: MagicMock,
    user: FFAdminUser,
    user_id: int | None,
    api_key_id: int | None,
) -> None:
    # Given
    mocked_generate_audit_log_records = mocker.patch(
        "edge_api.identities.models.generate_audit_log_records"
    )
    mocked_update_flagsmith_environments_v2_identity_overrides = mocker.patch(
        "edge_api.identities.models.update_flagsmith_environments_v2_identity_overrides"
    )

    feature_state_model = FeatureStateModel(
        feature=FeatureModel(id=1, name="test_feature", type="STANDARD"),
        enabled=True,
    )
    edge_identity_model.add_feature_override(feature_state_model)

    expected_changes = {
        "feature_overrides": {
            "test_feature": {
                "change_type": "-",
                "old": {
                    **feature_state_model.dict(),
                    "enabled": True,
                    "feature_state_value": None,
                },
            }
        }
    }
    expected_identity_uuid = str(edge_identity_model.identity_uuid)

    edge_identity_model.save(user=user)
    edge_identity_dynamo_wrapper_mock.reset_mock()
    mocked_generate_audit_log_records.reset_mock()
    mocked_update_flagsmith_environments_v2_identity_overrides.reset_mock()

    edge_identity_model.remove_feature_override(feature_state_model)

    # When
    edge_identity_model.save(user=user)

    # Then
    edge_identity_dynamo_wrapper_mock.put_item.assert_called_once()
    mocked_generate_audit_log_records.delay.assert_called_once_with(
        kwargs={
            "environment_api_key": edge_identity_model.environment_api_key,
            "identifier": edge_identity_model.identifier,
            "user_id": user_id,
            "changes": expected_changes,
            "identity_uuid": expected_identity_uuid,
            "master_api_key_id": api_key_id,
        }
    )
    mocked_update_flagsmith_environments_v2_identity_overrides.delay.assert_called_once_with(
        kwargs={
            "environment_api_key": edge_identity_model.environment_api_key,
            "changes": expected_changes,
            "identity_uuid": expected_identity_uuid,
            "identifier": edge_identity_model.identifier,
        }
    )


@pytest.mark.parametrize(
    "initial_enabled, initial_value, new_enabled, new_value",
    (
        (True, "initial", True, "updated"),
        (False, "initial", True, "initial"),
        (False, "initial", True, "updated"),
    ),
)
def test_save__feature_override_updated__generates_audit_records(
    initial_enabled: bool,
    initial_value: str,
    new_enabled: bool,
    new_value: str,
    mocker: MockerFixture,
    edge_identity_model: EdgeIdentity,
    edge_identity_dynamo_wrapper_mock: MagicMock,
    admin_user: FFAdminUser,
) -> None:
    # Given
    mocked_generate_audit_log_records = mocker.patch(
        "edge_api.identities.models.generate_audit_log_records"
    )
    mocked_update_flagsmith_environments_v2_identity_overrides = mocker.patch(
        "edge_api.identities.models.update_flagsmith_environments_v2_identity_overrides"
    )

    feature_state_model = FeatureStateModel(
        feature=FeatureModel(id=1, name="test_feature", type="STANDARD"),
        enabled=initial_enabled,
    )
    feature_state_model.set_value(initial_value)
    edge_identity_model.add_feature_override(feature_state_model)

    user = mocker.MagicMock()

    expected_changes = {
        "feature_overrides": {
            "test_feature": {
                "change_type": "~",
                "old": {
                    **feature_state_model.dict(),
                    "enabled": initial_enabled,
                    "feature_state_value": initial_value,
                },
                "new": {
                    **feature_state_model.dict(),
                    "enabled": new_enabled,
                    "feature_state_value": new_value,
                },
            }
        }
    }
    expected_identity_uuid = str(edge_identity_model.identity_uuid)

    edge_identity_model.save(user=user)
    edge_identity_dynamo_wrapper_mock.reset_mock()
    mocked_generate_audit_log_records.reset_mock()
    mocked_update_flagsmith_environments_v2_identity_overrides.reset_mock()

    feature_override = edge_identity_model.get_feature_state_by_featurestate_uuid(
        str(feature_state_model.featurestate_uuid)
    )
    feature_override.enabled = new_enabled  # type: ignore[union-attr]
    feature_override.set_value(new_value)  # type: ignore[union-attr]

    # When
    edge_identity_model.save(user=admin_user)

    # Then
    edge_identity_dynamo_wrapper_mock.put_item.assert_called_once()
    mocked_generate_audit_log_records.delay.assert_called_once_with(
        kwargs={
            "environment_api_key": edge_identity_model.environment_api_key,
            "identifier": edge_identity_model.identifier,
            "user_id": admin_user.id,
            "changes": expected_changes,
            "identity_uuid": expected_identity_uuid,
            "master_api_key_id": None,
        }
    )
    mocked_update_flagsmith_environments_v2_identity_overrides.delay.assert_called_once_with(
        kwargs={
            "environment_api_key": edge_identity_model.environment_api_key,
            "changes": expected_changes,
            "identity_uuid": expected_identity_uuid,
            "identifier": edge_identity_model.identifier,
        }
    )


def test_get_all_feature_states__post_v2_versioning_migration__returns_latest_overrides(
    environment: Environment,
    feature: Feature,
    feature_state: FeatureState,
    segment: Segment,
    segment_featurestate: FeatureState,
    django_assert_num_queries: DjangoAssertNumQueries,
) -> None:
    """
    Specific test to reproduce an issue seen after migrating our staging environment to
    v2 versioning.
    """

    # Given
    # Multiple versions (old style versioning) of a given environment feature state and segment override
    # to simulate the fact that we will be left with feature states that do NOT have a feature version
    # (because only the latest versions get migrated to v2 versioning).
    feature_state.clone(env=environment, live_from=timezone.now(), version=2)
    v2_segment_override = segment_featurestate.clone(
        env=environment, live_from=timezone.now(), version=2
    )

    enable_v2_versioning(environment.id)

    # and an identity belonging to the overridden segment
    Condition.objects.create(
        rule=SegmentRule.objects.create(segment=segment, type=SegmentRule.ALL_RULE),
        property=MATCHING_TRAIT_KEY,
        operator=EQUAL,
        value=MATCHING_TRAIT_VALUE,
    )
    edge_identity = EdgeIdentity(_matching_identity_model(environment.api_key))

    # When
    with django_assert_num_queries(8):
        feature_states = get_edge_identity_feature_states(edge_identity)

    # Then
    assert len(feature_states) == 1
    assert feature_states[0].feature_state == v2_segment_override


def test_delete__clickhouse_enabled__schedules_delayed_recount(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    project: Project,
    environment: Environment,
    edge_identity_model: EdgeIdentity,
    edge_identity_dynamo_wrapper_mock: MagicMock,
    enable_features: EnableFeaturesFixture,
) -> None:
    # Given
    enable_features("segment_membership_inspection")
    settings.CLICKHOUSE_ENABLED = True
    settings.TASK_RUN_METHOD = TaskRunMethod.TASK_PROCESSOR
    settings.SEGMENT_MEMBERSHIP_DELETE_REFRESH_DELAY_SECONDS = 120
    enqueue_membership_refresh_mock = mocker.patch(
        "segment_membership.services.enqueue_membership_refresh"
    )

    # When
    with freeze_time("2099-01-01T00:00:00Z"):
        edge_identity_model.delete(user=mocker.MagicMock())
        expected_delay_until = timezone.now() + timedelta(seconds=120)

    # Then
    enqueue_membership_refresh_mock.assert_called_once_with(
        project, delay_until=expected_delay_until
    )


def test_delete__clickhouse_disabled__does_not_schedule_recount(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    edge_identity_model: EdgeIdentity,
    edge_identity_dynamo_wrapper_mock: MagicMock,
) -> None:
    # Given
    settings.CLICKHOUSE_ENABLED = False
    enqueue_membership_refresh_mock = mocker.patch(
        "segment_membership.services.enqueue_membership_refresh"
    )

    # When
    edge_identity_model.delete(user=mocker.MagicMock())

    # Then
    enqueue_membership_refresh_mock.assert_not_called()


def test_delete__membership_flag_off__does_not_enqueue_refresh(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    edge_identity_model: EdgeIdentity,
    edge_identity_dynamo_wrapper_mock: MagicMock,
) -> None:
    # Given
    settings.CLICKHOUSE_ENABLED = True
    settings.TASK_RUN_METHOD = TaskRunMethod.TASK_PROCESSOR
    refresh_mock = mocker.patch(
        "segment_membership.tasks.refresh_project_segment_counts"
    )
    refresh_mock.task_identifier = "segment_membership.refresh_project_segment_counts"

    # When
    edge_identity_model.delete(user=mocker.MagicMock())

    # Then
    refresh_mock.delay.assert_not_called()
