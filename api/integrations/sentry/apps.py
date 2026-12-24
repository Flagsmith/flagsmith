from typing import Any

import sentry_sdk
from django.apps import AppConfig
from django.conf import settings
from sentry_sdk.integrations.django import DjangoIntegration
from sentry_sdk.types import Event, Hint

from .samplers import traces_sampler

DATA_SCRUBBING_OPTIONS: dict[str, Any] = {
    "data_collection": {
        "user_info": False,
        "cookies": {"mode": "off"},
        "http_headers": {"request": {"mode": "off"}},
        "http_bodies": [],
        "url_query_params": {"mode": "off"},
        "graphql": {"document": False, "variables": False},
        "gen_ai": {"inputs": False, "outputs": False},
        "database_query_data": False,
        "queues": False,
        "stack_frame_variables": False,
    },
    "max_breadcrumbs": 0,
}


# Claude suggests using this function to strip data from error messages and logs
# To enable, pass as `before_send` and `before_send_transaction` in sentry_sdk.init(...)
def scrub_event(event: Event, hint: Hint) -> Event:
    for exception in event.get("exception", {}).get("values", []):
        exception.pop("value", None)

    if "logentry" in event:
        message = "[Filtered]"
        if record := hint.get("log_record"):
            message = f"{record.name}:{record.funcName}:{record.lineno}"
        event["logentry"] = {"message": message}

    event.pop("extra", None)
    event["contexts"] = {
        name: context
        for name, context in event.get("contexts", {}).items()
        if name in {"trace", "runtime"}
    }
    event.get("request", {}).pop("url", None)

    if event.get("transaction_info", {}).get("source") != "route":
        event["transaction"] = "[Filtered]"

    spans = event.get("spans", [])
    if isinstance(spans, list):
        for span in spans:
            if span.get("op") == "http.client":
                span.pop("description", None)
                span.pop("data", None)

    return event


class SentryConfig(AppConfig):
    name = "integrations.sentry"

    def ready(self):  # type: ignore[no-untyped-def]
        if settings.SENTRY_SDK_DSN:
            sentry_sdk.init(
                dsn=settings.SENTRY_SDK_DSN,
                integrations=[DjangoIntegration()],
                environment=settings.ENV,
                traces_sampler=traces_sampler,
                **(
                    DATA_SCRUBBING_OPTIONS
                    if settings.SENTRY_DATA_SCRUBBING_ENABLED
                    else {"send_default_pii": True}
                ),
            )
