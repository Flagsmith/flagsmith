from enum import Enum
from typing import Any, Generator

from django.conf import settings
from django.core.cache import caches

from organisations.chargebee.client import chargebee_client
from organisations.chargebee.metadata import ChargebeeObjMetadata

CHARGEBEE_CACHE_KEY = "chargebee_items"

PLAN_ITEM_TYPE = "plan"


class ChargebeeResource(Enum):
    ITEM = "Item"
    ITEM_PRICE = "ItemPrice"


class ChargebeeCache:
    def __init__(self) -> None:
        self._cache = caches[settings.CHARGEBEE_CACHE_LOCATION]

    def refresh(self) -> None:
        plans, addons = self.fetch_item_prices()
        self._cache.set(CHARGEBEE_CACHE_KEY, {"plans": plans, "addons": addons})

    @property
    def plans(self) -> dict[str, ChargebeeObjMetadata]:
        return self._get_items()["plans"]

    @property
    def addons(self) -> dict[str, ChargebeeObjMetadata]:
        return self._get_items()["addons"]

    def _get_items(self) -> dict[str, dict[str, ChargebeeObjMetadata]]:
        chargebee_items = self._cache.get(CHARGEBEE_CACHE_KEY)
        if chargebee_items is None:
            self.refresh()
            chargebee_items = self._cache.get(CHARGEBEE_CACHE_KEY)
        return chargebee_items  # type: ignore[no-any-return]

    def fetch_item_prices(
        self,
    ) -> tuple[dict[str, ChargebeeObjMetadata], dict[str, ChargebeeObjMetadata]]:
        item_metadata = self.fetch_item_metadata()
        plans: dict[str, ChargebeeObjMetadata] = {}
        addons: dict[str, ChargebeeObjMetadata] = {}

        for entry in get_resource_generator(ChargebeeResource.ITEM_PRICE):
            item_price = entry.item_price
            metadata = ChargebeeObjMetadata(
                **{
                    **item_metadata.get(item_price.item_id, {}),
                    **(item_price.metadata or {}),
                }
            )
            if item_price.item_type == PLAN_ITEM_TYPE:
                plans[item_price.id] = metadata
            else:
                addons[item_price.id] = metadata  # One-off charges are addons too.

        return plans, addons

    def fetch_item_metadata(self) -> dict[str, dict[str, Any]]:
        return {
            entry.item.id: entry.item.metadata or {}
            for entry in get_resource_generator(ChargebeeResource.ITEM)
        }


def get_resource_generator(
    chargebee_resource: ChargebeeResource,
) -> Generator[Any, None, None]:
    next_offset = None
    while True:
        resource = getattr(chargebee_client, chargebee_resource.value)
        list_params_cls = resource.ListParams
        entries = resource.list(list_params_cls(limit=100, offset=next_offset))
        for entry in entries.list:
            yield entry

        if entries.next_offset:
            next_offset = entries.next_offset
            continue

        break
