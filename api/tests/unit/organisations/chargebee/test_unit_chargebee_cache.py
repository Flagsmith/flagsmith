from typing import Any

import pytest
from chargebee.models.item.responses import (  # type: ignore[import-untyped]
    ItemResponse,
    ListItemResponse,
)
from chargebee.models.item_price.responses import (  # type: ignore[import-untyped]
    ItemPriceResponse,
    ListItemPriceResponse,
)
from pytest_mock import MockerFixture

from organisations.chargebee.cache import (
    ChargebeeCache,
    ChargebeeResource,
    get_resource_generator,
)
from organisations.chargebee.metadata import ChargebeeObjMetadata


def _item(item_id: str, metadata: dict[str, Any] | None) -> ListItemResponse:
    return ListItemResponse(item=ItemResponse(id=item_id, metadata=metadata))


def _item_price(
    item_price_id: str,
    item_id: str,
    item_type: str,
    metadata: dict[str, Any] | None,
) -> ListItemPriceResponse:
    return ListItemPriceResponse(
        item_price=ItemPriceResponse(
            id=item_price_id,
            item_id=item_id,
            item_type=item_type,
            metadata=metadata,
        )
    )


@pytest.mark.parametrize(
    "resource", [ChargebeeResource.ITEM, ChargebeeResource.ITEM_PRICE]
)
def test_get_resource_generator__paginated_results__fetches_all_items(
    mocker: MockerFixture,
    resource: ChargebeeResource,
) -> None:
    # Given
    mocked_chargebee = mocker.patch(
        "organisations.chargebee.cache.chargebee_client", autospec=True
    )
    mocked_resource = getattr(mocked_chargebee, resource.value)

    # Let's generate some entries that we are going to return(in two parts)
    entries = [mocker.MagicMock() for _ in range(10)]

    # in the first call let's return the first 5 entries with a next_offset
    first_list_result = mocker.MagicMock(next_offset=5)
    first_list_result.list = entries[:5]

    # in the second call let's return the last 5 entries with no next_offset
    second_list_result = mocker.MagicMock(next_offset=None)
    second_list_result.list = entries[5:]

    mocked_resource.list.side_effect = [first_list_result, second_list_result]

    # When
    returned_items = list(get_resource_generator(resource))

    # Then
    assert returned_items == entries

    # We only made two calls with the correct offsets
    assert mocked_resource.ListParams.call_args_list == [
        mocker.call(limit=100, offset=None),
        mocker.call(limit=100, offset=5),
    ]


def test_chargebee_cache__plans_and_addons__populates_cache_correctly(
    mocker: MockerFixture, db: None
) -> None:
    # Given
    plan_id = "plan-USD-Yearly"
    addon_id = "addon-USD-Yearly"
    mocker.patch(
        "organisations.chargebee.cache.get_resource_generator",
        side_effect=[
            [_item("plan", None), _item("addon", None)],
            [
                _item_price(
                    plan_id,
                    "plan",
                    "plan",
                    {
                        "seats": 10,
                        "api_calls": 100,
                        "projects": 10,
                        "some_unknown_key": 1,  # should be ignored
                    },
                ),
                _item_price(
                    addon_id,
                    "addon",
                    "addon",
                    {
                        "seats": 1,
                        "api_calls": 10,
                        "projects": 1,
                        "some_unknown_key": 1,  # should be ignored
                    },
                ),
            ],
        ],
    )

    # When
    cache = ChargebeeCache()

    # Then
    assert len(cache.plans) == 1
    assert cache.plans[plan_id].seats == 10
    assert cache.plans[plan_id].api_calls == 100
    assert cache.plans[plan_id].projects == 10
    assert not hasattr(cache.plans[plan_id], "some_unknown_key")

    assert len(cache.addons) == 1
    assert cache.addons[addon_id].seats == 1
    assert cache.addons[addon_id].api_calls == 10
    assert cache.addons[addon_id].projects == 1
    assert not hasattr(cache.addons[addon_id], "some_unknown_key")


def test_chargebee_cache__one_off_charges__are_available_as_addons(
    mocker: MockerFixture, db: None
) -> None:
    # Given
    charge_id = "additional-api-calls-monthly"
    mocker.patch(
        "organisations.chargebee.cache.get_resource_generator",
        side_effect=[
            [_item("additional-api-calls", {"api_calls": 100000})],
            [_item_price(charge_id, "additional-api-calls", "charge", None)],
        ],
    )

    # When
    cache = ChargebeeCache()

    # Then
    assert cache.plans == {}
    assert cache.addons[charge_id].api_calls == 100000


@pytest.mark.parametrize(
    "item_metadata, item_price_metadata, expected_audit_log_visibility_days",
    [
        pytest.param({"audit_log_visibility_days": 14}, {}, 14, id="only-on-item"),
        pytest.param(
            {}, {"audit_log_visibility_days": 14}, 14, id="only-on-item-price"
        ),
        pytest.param(
            {"audit_log_visibility_days": 14},
            {"audit_log_visibility_days": 30},
            30,
            id="item-price-overrides-item",
        ),
        pytest.param(
            {"audit_log_visibility_days": 14},
            {"audit_log_visibility_days": None},
            None,
            id="item-price-null-overrides-item",
        ),
        pytest.param({}, {}, 0, id="absent-everywhere-falls-back-to-default"),
    ],
)
def test_chargebee_cache__plan_limits__resolve_against_parent_item(
    mocker: MockerFixture,
    db: None,
    item_metadata: dict[str, Any],
    item_price_metadata: dict[str, Any],
    expected_audit_log_visibility_days: int | None,
) -> None:
    # Given
    plan_id = "plan-USD-Yearly"
    mocker.patch(
        "organisations.chargebee.cache.get_resource_generator",
        side_effect=[
            [_item("plan", item_metadata)],
            [_item_price(plan_id, "plan", "plan", item_price_metadata)],
        ],
    )

    # When
    cache = ChargebeeCache()

    # Then
    assert (
        cache.plans[plan_id].audit_log_visibility_days
        == expected_audit_log_visibility_days
    )


def test_chargebee_cache__addon_limits__resolve_against_parent_item(
    mocker: MockerFixture, db: None
) -> None:
    # Given
    addon_id = "additional-team-members-USD-Yearly"
    mocker.patch(
        "organisations.chargebee.cache.get_resource_generator",
        side_effect=[
            [_item("additional-team-members", {"seats": 1, "api_calls": 0})],
            [_item_price(addon_id, "additional-team-members", "addon", {"seats": 5})],
        ],
    )

    # When
    cache = ChargebeeCache()

    # Then
    assert cache.addons[addon_id].seats == 5
    assert cache.addons[addon_id].api_calls == 0


def test_chargebee_cache__item_price_without_parent_item__falls_back_to_defaults(
    mocker: MockerFixture, db: None
) -> None:
    # Given
    plan_id = "plan-USD-Yearly"
    mocker.patch(
        "organisations.chargebee.cache.get_resource_generator",
        side_effect=[
            [],
            [_item_price(plan_id, "plan", "plan", None)],
        ],
    )

    # When
    cache = ChargebeeCache()

    # Then
    assert cache.plans[plan_id] == ChargebeeObjMetadata(
        seats=0,
        api_calls=0,
        audit_log_visibility_days=0,
        feature_history_visibility_days=7,
    )
