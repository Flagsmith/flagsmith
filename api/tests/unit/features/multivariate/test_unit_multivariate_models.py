from unittest.mock import MagicMock

import pytest
from django.db import IntegrityError, transaction

from environments.identities.models import Identity
from environments.models import Environment
from features.feature_types import MULTIVARIATE, STANDARD
from features.models import Feature, FeatureSegment, FeatureState
from features.multivariate.models import (
    MultivariateFeatureOption,
    MultivariateFeatureStateValue,
)
from projects.models import Project
from segments.models import Segment


def test_mv_feature_option_get_create_log_message__valid_feature__returns_expected_message(  # type: ignore[no-untyped-def]
    feature,
):
    # Given
    mvfo = MultivariateFeatureOption.objects.create(feature=feature, string_value="foo")

    history_instance = MagicMock()

    # When
    msg = mvfo.get_create_log_message(history_instance)

    # Then
    assert msg == f"Multivariate option added to feature '{feature.name}'."


def test_mv_feature_option_get_delete_log_message__valid_feature__returns_expected_message(  # type: ignore[no-untyped-def]
    feature,
):  # noqa: E501
    # Given
    mvfo = MultivariateFeatureOption.objects.create(feature=feature, string_value="foo")

    history_instance = MagicMock()

    # When
    msg = mvfo.get_delete_log_message(history_instance)

    # Then
    assert msg == f"Multivariate option removed from feature '{feature.name}'."


def test_mv_feature_option_get_delete_log_message__deleted_feature__returns_none(  # type: ignore[no-untyped-def]
    feature,
):
    # Given
    mvfo = MultivariateFeatureOption.objects.create(feature=feature, string_value="foo")
    # Since the `AFTER_CREATE` hook on MultivariateFeatureOption mutates
    # mvfo.feature directly, we need to make sure that we have the latest
    # changes in order for the `AFTER_DELETE` hook to behave correctly.
    mvfo.refresh_from_db()

    feature.delete()

    history_instance = MagicMock()

    # When
    msg = mvfo.get_delete_log_message(history_instance)

    # Then
    assert msg is None


def test_mv_feature_state_value_get_update_log_message__environment_default__returns_expected_message(  # type: ignore[no-untyped-def]
    multivariate_feature, environment
):
    # Given
    history_instance = MagicMock()

    mvfsv = MultivariateFeatureStateValue.objects.filter(
        feature_state__environment=environment
    ).first()

    # When
    msg = mvfsv.get_update_log_message(history_instance)  # type: ignore[union-attr]

    # Then
    assert (
        msg == f"Multivariate value changed for feature '{multivariate_feature.name}'."
    )


def test_mv_feature_state_value_get_update_log_message__identity_override__returns_expected_message(  # type: ignore[no-untyped-def]
    multivariate_feature, environment, identity
):
    # Given
    history_instance = MagicMock()

    identity_override = FeatureState.objects.create(
        feature=multivariate_feature, identity=identity, environment=environment
    )
    mvfsv = identity_override.multivariate_feature_state_values.create(
        multivariate_feature_option=multivariate_feature.multivariate_options.first(),
        percentage_allocation=100,
    )

    # When
    msg = mvfsv.get_update_log_message(history_instance)

    # Then
    assert (
        msg
        == f"Multivariate value changed for feature '{multivariate_feature.name}' and identity '{identity.identifier}'."
    )


def test_mv_feature_state_value_get_update_log_message__segment_override__returns_expected_message(  # type: ignore[no-untyped-def]
    multivariate_feature, environment, segment
):
    # Given
    history_instance = MagicMock()

    feature_segment = FeatureSegment.objects.create(
        segment=segment, feature=multivariate_feature, environment=environment
    )
    segment_override = FeatureState.objects.create(
        feature=multivariate_feature,
        feature_segment=feature_segment,
        environment=environment,
    )
    mvfsv = segment_override.multivariate_feature_state_values.create(
        multivariate_feature_option=multivariate_feature.multivariate_options.first(),
        percentage_allocation=100,
    )

    # When
    msg = mvfsv.get_update_log_message(history_instance)

    # Then
    assert (
        msg
        == f"Multivariate value changed for feature '{multivariate_feature.name}' and segment '{segment.name}'."
    )


@pytest.mark.parametrize(
    "percentage_allocation, expected_message",
    [
        (100, "Multivariate value changed for feature '{}' and segment '{}'."),
        (30, None),
    ],
)
def test_mv_feature_state_value_get_create_log_message__segment_override__returns_message_if_weight_differs_from_default(
    multivariate_feature: Feature,
    environment: Environment,
    segment: Segment,
    percentage_allocation: float,
    expected_message: str | None,
) -> None:
    # Given
    feature_segment = FeatureSegment.objects.create(
        segment=segment, feature=multivariate_feature, environment=environment
    )
    segment_override = FeatureState.objects.create(
        feature=multivariate_feature,
        feature_segment=feature_segment,
        environment=environment,
    )
    mvfsv = segment_override.multivariate_feature_state_values.create(
        multivariate_feature_option=multivariate_feature.multivariate_options.first(),
        percentage_allocation=percentage_allocation,
    )

    # When
    msg = mvfsv.get_create_log_message(MagicMock())

    # Then
    assert msg == (
        expected_message
        and expected_message.format(multivariate_feature.name, segment.name)
    )


def test_mv_feature_option_delete__last_option_deleted__converts_feature_to_standard(  # type: ignore[no-untyped-def]
    multivariate_feature,
):
    # Given
    assert multivariate_feature.type == MULTIVARIATE
    mv_options = multivariate_feature.multivariate_options.all()

    # When - first, let's delete the first mv option
    mv_options[0].delete()

    # Then - the feature should still be multivariate
    multivariate_feature.refresh_from_db()
    assert multivariate_feature.type == MULTIVARIATE

    # When - next, let's delete the remaining mv options
    for mv_option in mv_options:
        mv_option.delete()

    # Then
    multivariate_feature.refresh_from_db()
    assert multivariate_feature.type == STANDARD


def test_mv_feature_option_create__standard_feature__converts_feature_to_multivariate(  # type: ignore[no-untyped-def]
    feature,
):
    # Given
    assert feature.type == STANDARD

    # When
    MultivariateFeatureOption.objects.create(feature=feature, string_value="foo")

    # Then
    feature.refresh_from_db()
    assert feature.type == MULTIVARIATE


def test_mv_feature_state_value_get_skip_create_audit_log__identity_deleted__returns_true(
    multivariate_feature: MultivariateFeatureOption,
    environment: Environment,
    identity: Identity,
) -> None:
    # Given
    identity_override = FeatureState.objects.create(
        feature=multivariate_feature, identity=identity, environment=environment
    )
    mvfsv = identity_override.multivariate_feature_state_values.create(
        multivariate_feature_option=multivariate_feature.multivariate_options.first(),
        percentage_allocation=100,
    )

    # When
    identity.delete()

    # Then
    mvfsv_history_instance = MultivariateFeatureStateValue.history.filter(
        id=mvfsv.id, history_type="-"
    ).first()

    assert mvfsv_history_instance.instance.get_skip_create_audit_log() is True


def test_mv_feature_state_value_get_skip_create_audit_log__segment_deleted__returns_true(
    multivariate_feature: MultivariateFeatureOption,
    environment: Environment,
    segment: Segment,
) -> None:
    # Given
    feature_segment = FeatureSegment.objects.create(
        segment=segment, feature=multivariate_feature, environment=environment
    )
    segment_override = FeatureState.objects.create(
        feature=multivariate_feature,
        feature_segment=feature_segment,
        environment=environment,
    )
    mvfsv = segment_override.multivariate_feature_state_values.create(
        multivariate_feature_option=multivariate_feature.multivariate_options.first(),
        percentage_allocation=100,
    )

    # When
    segment.delete()

    # Then
    mvfsv_history_instance = MultivariateFeatureStateValue.history.filter(
        id=mvfsv.id, history_type="-"
    ).first()

    assert mvfsv_history_instance.instance.get_skip_create_audit_log() is True


def test_mv_feature_option_key__not_provided__defaults_to_none(
    feature: Feature,
) -> None:
    # Given / When
    mvfo = MultivariateFeatureOption.objects.create(feature=feature, string_value="foo")

    # Then
    assert mvfo.key is None


def test_mv_feature_option_key__duplicate_non_null_key_for_same_feature__raises_integrity_error(
    feature: Feature,
) -> None:
    # Given
    MultivariateFeatureOption.objects.create(
        feature=feature, string_value="foo", key="control"
    )

    # When / Then
    with pytest.raises(IntegrityError), transaction.atomic():
        MultivariateFeatureOption.objects.create(
            feature=feature, string_value="bar", key="control"
        )


def test_mv_feature_option_key__multiple_null_keys_for_same_feature__allowed(
    feature: Feature,
) -> None:
    # Given / When
    MultivariateFeatureOption.objects.create(feature=feature, string_value="foo")
    MultivariateFeatureOption.objects.create(feature=feature, string_value="bar")

    # Then
    assert (
        MultivariateFeatureOption.objects.filter(
            feature=feature, key__isnull=True
        ).count()
        == 2
    )


def test_mv_feature_option_key__same_key_for_different_features__allowed(
    feature: Feature,
    project: Project,
) -> None:
    # Given
    other_feature = Feature.objects.create(name="other_feature", project=project)

    # When
    MultivariateFeatureOption.objects.create(
        feature=feature, string_value="foo", key="control"
    )
    MultivariateFeatureOption.objects.create(
        feature=other_feature, string_value="bar", key="control"
    )

    # Then
    assert MultivariateFeatureOption.objects.filter(key="control").count() == 2


def test_mv_feature_state_value_get_skip_create_audit_log__feature_deleted__returns_true(
    multivariate_feature: MultivariateFeatureOption,
    environment: Environment,
) -> None:
    # Given
    mvfsv = MultivariateFeatureStateValue.objects.filter(
        feature_state__environment=environment
    ).first()

    # When
    multivariate_feature.delete()

    # Then
    mvfsv_history_instance = MultivariateFeatureStateValue.history.filter(
        id=mvfsv.id,  # type: ignore[union-attr]
        history_type="-",
    ).first()

    assert mvfsv_history_instance.instance.get_skip_create_audit_log() is True
