import typing

from django.db.models import Model
from rest_framework.serializers import ModelSerializer

from integrations.common.constants import SECRET_FIELD_NAMES


class _BaseIntegrationModelSerializer(ModelSerializer):  # type: ignore[type-arg]
    one_to_one_field_name = None

    def to_representation(self, instance: typing.Any) -> dict[str, typing.Any]:
        representation: dict[str, typing.Any] = super().to_representation(instance)
        if not self.context.get("can_view_secrets"):
            for field_name in SECRET_FIELD_NAMES:
                representation.pop(field_name, None)
        return representation

    def create(self, validated_data):  # type: ignore[no-untyped-def]
        if existing_obj := self._get_existing_integration_model_obj(validated_data):
            existing_obj.deleted_at = None  # type: ignore[attr-defined]
            return self.update(instance=existing_obj, validated_data=validated_data)
        return super().create(validated_data)

    def _get_existing_integration_model_obj(
        self,
        validated_data: dict,  # type: ignore[type-arg]
    ) -> typing.Optional[Model]:
        """
        Get the existing integration model (e.g. MixpanelConfig) for the given one-to-one related
        model (e.g. Environment) if one exists.
        """
        one_to_one_related_obj = validated_data.get(self.one_to_one_field_name)
        return (  # type: ignore[no-any-return]
            self.Meta.model.objects.all_with_deleted()  # type: ignore[attr-defined]
            .filter(**{self.one_to_one_field_name: one_to_one_related_obj})
            .first()
        )


class BaseEnvironmentIntegrationModelSerializer(_BaseIntegrationModelSerializer):
    one_to_one_field_name = "environment"  # type: ignore[assignment]


class BaseProjectIntegrationModelSerializer(_BaseIntegrationModelSerializer):
    one_to_one_field_name = "project_id"  # type: ignore[assignment]


class BaseOrganisationIntegrationModelSerializer(_BaseIntegrationModelSerializer):
    one_to_one_field_name = "organisation_id"  # type: ignore[assignment]
