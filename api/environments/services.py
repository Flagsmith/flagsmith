from collections.abc import Iterable

import structlog
from flagsmith_schemas.api import V1EnvironmentDocumentResponse
from pydantic import ValidationError

from environments.constants import IDENTITY_INTEGRATIONS_RELATION_NAMES
from environments.exceptions import EnvironmentNotFoundError
from environments.models import Environment, StoredEnvironmentDocument
from util.mappers.sdk import (
    map_environment_to_sdk_document,
    map_sdk_document_to_json,
)

logger = structlog.get_logger("environments")


def get_environment(environment_api_key: str) -> Environment:
    """Fetch an environment by its client-side key, or refuse with a 404."""
    try:
        return Environment.objects.get(api_key=environment_api_key)  # type: ignore[no-any-return]
    except Environment.DoesNotExist:
        raise EnvironmentNotFoundError(environment_api_key) from None


def build_valid_environment_documents(
    environments: Iterable[Environment],
) -> dict[str, V1EnvironmentDocumentResponse]:
    document_by_api_key: dict[str, V1EnvironmentDocumentResponse] = {}
    for environment in environments:
        try:
            document = map_environment_to_sdk_document(environment)
        except ValidationError as exc:
            logger.error(
                "document.build_failed",
                exc_info=exc,
                environment__id=environment.id,
                project__id=environment.project_id,
                organisation__id=environment.project.organisation_id,
            )
            continue
        document_by_api_key[environment.api_key] = document
    return document_by_api_key


def store_environment_documents(
    document_by_api_key: dict[str, V1EnvironmentDocumentResponse],
    environments: Iterable[Environment],
) -> None:
    StoredEnvironmentDocument.objects.bulk_create(
        [
            StoredEnvironmentDocument(
                api_key=environment.api_key,
                document=map_sdk_document_to_json(document),
                has_identity_integrations=any(
                    not configuration.deleted
                    for relation in IDENTITY_INTEGRATIONS_RELATION_NAMES
                    if (configuration := getattr(environment, relation, None))
                    is not None
                ),
            )
            for environment in environments
            if (document := document_by_api_key.get(environment.api_key)) is not None
        ],
        update_conflicts=True,
        unique_fields=["api_key"],
        update_fields=["document", "has_identity_integrations", "updated_at"],
    )


def delete_environment_document(api_key: str) -> None:
    StoredEnvironmentDocument.objects.filter(api_key=api_key).delete()
