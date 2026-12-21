import logging
import typing

from rudderstack.analytics import (  # type: ignore[import-untyped]
    Client as RudderstackClient,
)

from environments.identities.models import Identity
from environments.identities.traits.models import Trait
from evaluation.types import EvaluatedFeatureState
from integrations.common.mappers import map_feature_states_to_feature_properties
from integrations.common.wrapper import AbstractBaseIdentityIntegrationWrapper

from .models import RudderstackConfiguration

logger = logging.getLogger(__name__)


class RudderstackWrapper(AbstractBaseIdentityIntegrationWrapper):  # type: ignore[type-arg]
    def __init__(self, config: RudderstackConfiguration):
        # Each environment has its own key and URL, so each wrapper needs its
        # own client. Without sync_mode, each client would start its own
        # upload thread.
        self.analytics = RudderstackClient(
            write_key=config.api_key, sync_mode=True, host=config.base_url
        )

    def _identify_user(self, user_data: dict) -> None:  # type: ignore[type-arg]
        self.analytics.identify(**user_data)

    def generate_user_data(
        self,
        identity: Identity,
        feature_states: typing.List[EvaluatedFeatureState],
        trait_models: typing.List[Trait] = None,  # type: ignore[assignment]
    ) -> dict:  # type: ignore[type-arg]
        feature_properties = map_feature_states_to_feature_properties(feature_states)

        return {
            "user_id": identity.identifier,
            "traits": feature_properties,
        }
