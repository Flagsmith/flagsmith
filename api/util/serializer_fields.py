from typing import Any, TypeVar

from django.db.models import Model, QuerySet
from rest_framework import serializers

_ModelT = TypeVar("_ModelT", bound=Model)


class ScopedPrimaryKeyRelatedField(serializers.PrimaryKeyRelatedField[_ModelT]):
    """Resolve references within a scope supplied by the server in serializer context."""

    def __init__(
        self,
        *,
        queryset: QuerySet[_ModelT],
        scope_field: str,
        scope_context_key: str,
        **kwargs: Any,
    ) -> None:
        super().__init__(queryset=queryset, **kwargs)
        self.scope_field = scope_field
        self.scope_context_key = scope_context_key

    def get_queryset(self) -> QuerySet[_ModelT]:
        queryset = super().get_queryset()
        scope = self.context.get(self.scope_context_key)
        if scope is None:
            return queryset.none()
        return queryset.filter(**{self.scope_field: scope})
