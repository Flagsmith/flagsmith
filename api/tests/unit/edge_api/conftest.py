import uuid

import pytest
from mypy_boto3_dynamodb.service_resource import Table

from environments.dynamodb import (
    DynamoEnvironmentV2Wrapper,
    DynamoIdentityWrapper,
)
from environments.dynamodb.types import IdentityOverrideV2
from environments.dynamodb.utils import (
    get_environments_v2_identity_override_document_key,
)
from environments.models import Environment
from features.models import Feature, FeatureState
from projects.models import Project
from util.engine_models.identities.models import IdentityModel
from util.mappers import (
    map_engine_identity_to_identity_document,
    map_feature_state_to_engine,
    map_identity_override_to_identity_override_document,
)


def _put_identity_override(
    table: Table,
    environment: Environment,
    feature: Feature,
    identifier: str,
    identity_uuid: str,
) -> str:
    document = map_identity_override_to_identity_override_document(
        IdentityOverrideV2(
            environment_id=str(environment.id),
            environment_api_key=environment.api_key,
            document_key=get_environments_v2_identity_override_document_key(
                feature_id=feature.id,
                identity_uuid=identity_uuid,
            ),
            identifier=identifier,
            identity_uuid=identity_uuid,
            feature_state=map_feature_state_to_engine(
                FeatureState(
                    feature=feature,
                    enabled=True,
                    environment=environment,
                ),
            ),
        )
    )
    table.put_item(Item=document)
    return str(document["document_key"])


def _put_identity(
    table: Table,
    environment: Environment,
    feature: Feature | None,
    identifier: str,
    identity_uuid: str,
) -> None:
    identity = IdentityModel(
        identifier=identifier,
        environment_api_key=environment.api_key,
        identity_uuid=uuid.UUID(identity_uuid),
    )
    if feature:
        identity.identity_features.append(
            map_feature_state_to_engine(
                FeatureState(
                    feature=feature,
                    enabled=True,
                    environment=environment,
                ),
            )
        )
    table.put_item(Item=map_engine_identity_to_identity_document(identity))


@pytest.fixture()
def orphaned_overrides(
    flagsmith_environments_v2_table: Table,
    flagsmith_identities_table: Table,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamo_enabled_project: Project,
    environment: Environment,
    feature: Feature,
) -> dict[str, str]:
    """
    Four identity overrides: one still valid, and one for each way of going stale.
    """
    document_keys = {}

    valid_uuid = str(uuid.uuid4())
    document_keys["valid"] = _put_identity_override(
        flagsmith_environments_v2_table, environment, feature, "valid", valid_uuid
    )
    _put_identity(flagsmith_identities_table, environment, feature, "valid", valid_uuid)

    # The identity was deleted, so no document exists for the identifier.
    document_keys["identity_deleted"] = _put_identity_override(
        flagsmith_environments_v2_table,
        environment,
        feature,
        "identity-deleted",
        str(uuid.uuid4()),
    )

    # The identifier was recreated, so it resolves to a different identity.
    document_keys["identity_uuid_changed"] = _put_identity_override(
        flagsmith_environments_v2_table,
        environment,
        feature,
        "uuid-changed",
        str(uuid.uuid4()),
    )
    _put_identity(
        flagsmith_identities_table,
        environment,
        feature,
        "uuid-changed",
        str(uuid.uuid4()),
    )

    # The same identity no longer overrides the feature.
    override_removed_uuid = str(uuid.uuid4())
    document_keys["override_removed"] = _put_identity_override(
        flagsmith_environments_v2_table,
        environment,
        feature,
        "override-removed",
        override_removed_uuid,
    )
    _put_identity(
        flagsmith_identities_table,
        environment,
        None,
        "override-removed",
        override_removed_uuid,
    )

    return document_keys


@pytest.fixture()
def orphaned_overrides_for_one_identity(
    flagsmith_environments_v2_table: Table,
    flagsmith_identities_table: Table,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamo_enabled_project: Project,
    environment: Environment,
    feature: Feature,
) -> dict[str, str]:
    """
    One live identity overriding nothing, left with an override on each of two features.
    """
    other_feature = Feature.objects.create(
        name="other_feature", project=dynamo_enabled_project
    )
    identity_uuid = str(uuid.uuid4())
    document_keys = {
        override_feature.name: _put_identity_override(
            flagsmith_environments_v2_table,
            environment,
            override_feature,
            "spans-groups",
            identity_uuid,
        )
        for override_feature in (feature, other_feature)
    }
    _put_identity(
        flagsmith_identities_table, environment, None, "spans-groups", identity_uuid
    )
    return document_keys
