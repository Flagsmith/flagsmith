from segments.serializers import ConditionSerializer


def test_percentage_split_defaults_missing_or_blank_property_to_identity_key():
    conditions = [
        {"operator": "PERCENTAGE_SPLIT", "value": "50"},
        {"operator": "PERCENTAGE_SPLIT", "property": None, "value": "50"},
        {"operator": "PERCENTAGE_SPLIT", "property": "", "value": "50"},
    ]

    for condition in conditions:
        serializer = ConditionSerializer(data=condition)

        assert serializer.is_valid(), serializer.errors
        assert serializer.validated_data["property"] == "$.identity.key"


def test_non_percentage_split_still_rejects_blank_property():
    serializer = ConditionSerializer(
        data={"operator": "EQUAL", "property": "", "value": "example"}
    )

    assert not serializer.is_valid()
    assert "property" in serializer.errors
