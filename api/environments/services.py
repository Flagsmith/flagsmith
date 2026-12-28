from collections.abc import Iterable

import structlog
from pydantic import ValidationError

from environments.exceptions import EnvironmentNotFoundError
from environments.models import Environment, EnvironmentDocument
from util.mappers.sdk import (
    SDKDocument,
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
) -> dict[str, SDKDocument]:
    """Build the SDK document of each environment, leaving out those with invalid data."""
    document_by_api_key: dict[str, SDKDocument] = {}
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


def store_environment_documents(document_by_api_key: dict[str, SDKDocument]) -> None:
    """Create or overwrite the stored document of each environment."""
    EnvironmentDocument.objects.bulk_create(
        [
            EnvironmentDocument(
                api_key=api_key,
                document=map_sdk_document_to_json(document),
            )
            for api_key, document in document_by_api_key.items()
        ],
        update_conflicts=True,
        unique_fields=["api_key"],
        update_fields=["document", "updated_at"],
    )


def delete_environment_document(api_key: str) -> None:
    """Delete the stored document of an environment, if there is one."""
    EnvironmentDocument.objects.filter(api_key=api_key).delete()
