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
from tests.types import (
    OrphanedOverrideCase,
    PutIdentityFixture,
    PutIdentityOverrideFixture,
)
from util.engine_models.identities.models import IdentityModel
from util.mappers import (
    map_engine_identity_to_identity_document,
    map_feature_state_to_engine,
    map_identity_override_to_identity_override_document,
)


@pytest.fixture()
def put_identity_override(
    flagsmith_environments_v2_table: Table,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    environment: Environment,
) -> PutIdentityOverrideFixture:
    def _put_identity_override(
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
        flagsmith_environments_v2_table.put_item(Item=document)
        return str(document["document_key"])

    return _put_identity_override


@pytest.fixture()
def put_identity(
    flagsmith_identities_table: Table,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    environment: Environment,
) -> PutIdentityFixture:
    def _put_identity(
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
        flagsmith_identities_table.put_item(
            Item=map_engine_identity_to_identity_document(identity)
        )

    return _put_identity


@pytest.fixture()
def orphaned_overrides(
    dynamo_enabled_project: Project,
    feature: Feature,
    put_identity_override: PutIdentityOverrideFixture,
    put_identity: PutIdentityFixture,
) -> dict[OrphanedOverrideCase, str]:
    """
    Four identity overrides: one still valid, and one for each way of going stale.
    """
    document_keys: dict[OrphanedOverrideCase, str] = {}

    valid_uuid = str(uuid.uuid4())
    document_keys["valid"] = put_identity_override(
        feature=feature, identifier="valid", identity_uuid=valid_uuid
    )
    put_identity(feature=feature, identifier="valid", identity_uuid=valid_uuid)

    # The identity was deleted, so no document exists for the identifier.
    document_keys["identity_deleted"] = put_identity_override(
        feature=feature,
        identifier="identity-deleted",
        identity_uuid=str(uuid.uuid4()),
    )

    # The identifier was recreated, so it resolves to a different identity.
    document_keys["identity_uuid_changed"] = put_identity_override(
        feature=feature,
        identifier="uuid-changed",
        identity_uuid=str(uuid.uuid4()),
    )
    put_identity(
        feature=feature,
        identifier="uuid-changed",
        identity_uuid=str(uuid.uuid4()),
    )

    # The same identity no longer overrides the feature.
    override_removed_uuid = str(uuid.uuid4())
    document_keys["override_removed"] = put_identity_override(
        feature=feature,
        identifier="override-removed",
        identity_uuid=override_removed_uuid,
    )
    put_identity(
        feature=None,
        identifier="override-removed",
        identity_uuid=override_removed_uuid,
    )

    return document_keys
