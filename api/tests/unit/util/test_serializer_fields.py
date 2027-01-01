import pytest
from django.contrib.contenttypes.models import ContentType
from rest_framework import serializers

from util.serializer_fields import ScopedPrimaryKeyRelatedField

pytestmark = pytest.mark.django_db


class ContentTypeSelectionSerializer(serializers.Serializer[None]):
    content_type = ScopedPrimaryKeyRelatedField(
        queryset=ContentType.objects.all(),
        scope_field="app_label",
        scope_context_key="app_label",
        required=False,
        allow_null=True,
        help_text="The selected content type.",
    )


def test_scoped_field__matching_scope__resolves_reference(
    project_content_type: ContentType,
) -> None:
    # Given
    serializer = ContentTypeSelectionSerializer(
        data={"content_type": project_content_type.pk},
        context={"app_label": project_content_type.app_label},
    )

    # When
    serializer.is_valid(raise_exception=True)

    # Then
    assert serializer.validated_data["content_type"] == project_content_type


@pytest.mark.parametrize("data", [{}, {"content_type": None}])
def test_scoped_field__optional_reference__accepts_missing_or_null(
    data: dict[str, None],
) -> None:
    # Given
    serializer = ContentTypeSelectionSerializer(data=data)

    # When
    serializer.is_valid(raise_exception=True)

    # Then
    assert serializer.validated_data == data


@pytest.mark.parametrize("scope", [None, "another_app"])
def test_scoped_field__without_matching_scope__rejects_reference(
    project_content_type: ContentType,
    scope: str | None,
) -> None:
    # Given
    serializer = ContentTypeSelectionSerializer(
        data={"content_type": project_content_type.pk},
        context={"app_label": scope} if scope is not None else {},
    )

    # When
    result = serializer.is_valid()

    # Then
    assert not result
    assert serializer.errors["content_type"][0].code == "does_not_exist"
