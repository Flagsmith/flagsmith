import json
from typing import TYPE_CHECKING, TypeAlias

from environments.constants import IDENTITY_INTEGRATIONS_RELATION_NAMES
from evaluation.services import get_edge_identity_override_value
from util.mappers.engine import (
    map_environment_to_engine,
    map_identity_to_engine,
)
from util.renderers import PydanticJSONEncoder

if TYPE_CHECKING:  # pragma: no cover
    from environments.models import Environment


SDKDocumentValue: TypeAlias = (
    dict[str, "SDKDocumentValue"] | list["SDKDocumentValue"] | str | bool | None | float
)
SDKDocument: TypeAlias = dict[str, SDKDocumentValue]

SDK_DOCUMENT_EXCLUDE: dict[str, bool | dict[str, set[str]]] = {
    **dict.fromkeys(IDENTITY_INTEGRATIONS_RELATION_NAMES, True),
    "dynatrace_config": True,
    "onboarding_pending": True,
    # System-owned identity data must never reach local-eval SDKs.
    "identity_overrides": {"__all__": {"system_traits"}},
}


def map_environment_to_sdk_document(environment: "Environment") -> SDKDocument:
    """Map an `Environment` to a document used by SDKs on local evaluation.

    It's virtually the same data that gets indexed in DynamoDB, except it
    presents identity overrides and omits information irrelevant to SDKs.
    """
    engine_environment = map_environment_to_engine(environment, with_integrations=False)

    if environment.use_identity_overrides_in_local_eval:
        identities_with_overrides = {}
        for feature_state in environment.feature_states.all():
            if (identity_id := feature_state.identity_id) and (
                identity_id not in identities_with_overrides
            ):
                identities_with_overrides[identity_id] = feature_state.identity
        engine_environment.identity_overrides = [
            map_identity_to_engine(identity, with_traits=False)
            for identity in identities_with_overrides.values()
        ]
        # Deferred: `edge_api.identities.models` imports this module's package.
        from edge_api.identities.models import EdgeIdentity

        # SDKs serve the value of an identity override as is, ignoring its variants.
        for identity in engine_environment.identity_overrides:
            for override in identity.identity_features:
                if override.multivariate_feature_state_values:
                    override.feature_state_value = get_edge_identity_override_value(
                        EdgeIdentity(identity), override, environment=environment
                    )

    return engine_environment.model_dump(exclude=SDK_DOCUMENT_EXCLUDE)


def map_sdk_document_to_json(document: SDKDocument) -> SDKDocument:
    document_json: SDKDocument = json.loads(
        json.dumps(document, cls=PydanticJSONEncoder)
    )
    return document_json
