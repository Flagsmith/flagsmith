from typing import Any

from rest_framework import serializers

MAX_DEPENDENCY_CHANGES = 50


class ChangeRequestReferenceSerializer(serializers.Serializer[None]):
    change_request = serializers.IntegerField()


class DependencyChangeSerializer(serializers.Serializer[None]):
    feature_id = serializers.IntegerField()
    prerequisite_feature_id = serializers.IntegerField()


class DependencyChangeOperationSerializer(serializers.Serializer[None]):
    index = serializers.IntegerField()
    action = serializers.ChoiceField(choices=["add", "remove"])
    feature_id = serializers.IntegerField()
    prerequisite_feature_id = serializers.IntegerField()


class DependencyChangesRefusedDetailSerializer(serializers.Serializer[None]):
    code = serializers.CharField()
    message = serializers.CharField()
    operation = DependencyChangeOperationSerializer(required=False)


class DependencyChangesSerializer(serializers.Serializer[None]):
    remove = DependencyChangeSerializer(many=True, default=list)
    add = DependencyChangeSerializer(many=True, default=list)

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        removals = [
            (change["feature_id"], change["prerequisite_feature_id"])
            for change in attrs["remove"]
        ]
        additions = [
            (change["feature_id"], change["prerequisite_feature_id"])
            for change in attrs["add"]
        ]
        if not removals and not additions:
            raise serializers.ValidationError("Provide at least one change.")
        if len(removals) + len(additions) > MAX_DEPENDENCY_CHANGES:
            raise serializers.ValidationError(
                f"Provide at most {MAX_DEPENDENCY_CHANGES} changes at once."
            )
        if len(set(removals)) != len(removals) or len(set(additions)) != len(additions):
            raise serializers.ValidationError("Provide each change only once.")
        if set(removals) & set(additions):
            raise serializers.ValidationError(
                "Cannot both add and remove the same dependency."
            )
        return attrs
