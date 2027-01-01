from typing import Any
from urllib.parse import urlparse

from django.conf import settings
from rest_framework import serializers

from trust_relationships.models import TrustRelationship
from trust_relationships.oidc import get_claim_rules_error
from trust_relationships.services import (
    create_trust_relationship,
    update_trust_relationship,
)
from trust_relationships.types import ClaimRule


class TokenExchangeRequestSerializer(serializers.Serializer[None]):
    token = serializers.CharField(
        help_text="An OIDC token issued by a trusted identity provider, "
        "e.g. a GitHub Actions job token. With `organisation`, its `aud` claim "
        "must be this instance's API URL, e.g. `https://api.flagsmith.com`.",
    )
    organisation = serializers.IntegerField(
        required=False,
        help_text="ID of the organisation whose trust relationships the token "
        "is matched against. Omitting it is deprecated, and only works for "
        "trust relationships created before it was introduced.",
    )


class TokenExchangeResponseSerializer(serializers.Serializer[dict[str, Any]]):
    access_token = serializers.CharField(
        help_text="Short-lived access token for the Management API.",
    )
    token_type = serializers.CharField(help_text='Always "Bearer".')
    expires_in = serializers.IntegerField(
        help_text="Access token lifetime in seconds.",
    )


class ClaimRuleSerializer(serializers.Serializer[ClaimRule]):
    claim = serializers.CharField(max_length=255)
    values = serializers.ListField(
        child=serializers.CharField(max_length=500),
        min_length=1,
    )


class TrustRelationshipSerializer(serializers.ModelSerializer[TrustRelationship]):
    # Deliberately required: an omitted `is_admin` on a full update would
    # otherwise silently escalate a non-admin trust relationship to admin.
    is_admin = serializers.BooleanField()
    claim_rules = ClaimRuleSerializer(many=True, required=False)
    master_api_key_id = serializers.CharField(read_only=True)
    master_api_key_prefix = serializers.CharField(
        source="master_api_key.prefix", read_only=True
    )

    class Meta:
        model = TrustRelationship
        fields = (
            "id",
            "name",
            "issuer",
            "audience",
            "claim_rules",
            "is_admin",
            "master_api_key_id",
            "master_api_key_prefix",
            "created_at",
            "created_by",
        )
        # `audience` is only set on legacy trust relationships; see the model.
        read_only_fields = ("id", "audience", "created_at", "created_by")

    def validate_issuer(self, issuer: str) -> str:
        parsed = urlparse(issuer)
        if parsed.scheme != "https":
            raise serializers.ValidationError("Issuer must be an https:// URL.")
        if parsed.query or parsed.fragment:
            raise serializers.ValidationError(
                "Issuer must not contain a query string or fragment."
            )
        # Stored verbatim: OIDC matches `iss` by exact string, and issuers
        # such as Auth0's legitimately end in a slash. Discovery strips the
        # slash locally when building its URL.
        return issuer

    def validate_is_admin(self, is_admin: bool) -> bool:
        if is_admin is False and not settings.IS_RBAC_INSTALLED:
            raise serializers.ValidationError(
                "RBAC is not installed, cannot create non-admin trust relationship"
            )
        return is_admin

    def validate_claim_rules(self, claim_rules: list[ClaimRule]) -> list[ClaimRule]:
        # DRF yields OrderedDicts; store plain JSON.
        return [
            ClaimRule(claim=rule["claim"], values=rule["values"])
            for rule in claim_rules
        ]

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        # Partial updates are validated as the trust relationship they leave.
        issuer = attrs.get("issuer", getattr(self.instance, "issuer", ""))
        claim_rules = attrs.get(
            "claim_rules", getattr(self.instance, "claim_rules", [])
        )
        if error := get_claim_rules_error(issuer, claim_rules):
            raise serializers.ValidationError({"claim_rules": [error]})
        # Legacy exchanges match on (issuer, audience), which must stay unique.
        legacy_audience = getattr(self.instance, "audience", None)
        if (
            legacy_audience
            and TrustRelationship.objects.filter(
                issuer=issuer, audience=legacy_audience
            )
            .exclude(id=self.instance.id)  # type: ignore[union-attr]
            .exists()
        ):
            raise serializers.ValidationError(
                {
                    "issuer": [
                        "Another trust relationship with this issuer uses the "
                        "same legacy audience."
                    ]
                }
            )
        return attrs

    def create(self, validated_data: dict[str, Any]) -> TrustRelationship:
        validated_data.setdefault("claim_rules", [])
        return create_trust_relationship(**validated_data)

    def update(
        self, instance: TrustRelationship, validated_data: dict[str, Any]
    ) -> TrustRelationship:
        return update_trust_relationship(
            trust_relationship=instance,
            name=validated_data.get("name", instance.name),
            issuer=validated_data.get("issuer", instance.issuer),
            is_admin=validated_data.get("is_admin", instance.is_admin),
            claim_rules=validated_data.get("claim_rules", instance.claim_rules),
        )
