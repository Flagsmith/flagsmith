from fnmatch import fnmatchcase
from functools import lru_cache
from typing import Any
from urllib.parse import urlparse

import jwt
import requests

from integrations.github import constants as github_constants
from trust_relationships.constants import (
    CLAIM_RULE_WILDCARD_CHARACTERS,
    DISCOVERY_TIMEOUT_SECONDS,
)
from trust_relationships.exceptions import InvalidTokenError
from trust_relationships.types import ClaimRule


@lru_cache(maxsize=128)
def get_jwks_client(issuer: str) -> jwt.PyJWKClient:
    """Resolve an issuer's JWKS endpoint via OIDC discovery.

    Only successful lookups are cached; the returned client caches fetched
    keys internally.
    """
    try:
        # Strip any trailing slash here so discovery hits
        # `.../.well-known/openid-configuration`, not `...//.well-known/...`.
        base_url = issuer.rstrip("/")
        response = requests.get(
            f"{base_url}/.well-known/openid-configuration",
            timeout=DISCOVERY_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        jwks_uri = response.json()["jwks_uri"]
    except (requests.RequestException, ValueError, KeyError) as exc:
        raise InvalidTokenError("Unable to resolve issuer signing keys.") from exc
    if urlparse(jwks_uri).scheme != "https":
        raise InvalidTokenError("Issuer JWKS endpoint must be served over https.")
    return jwt.PyJWKClient(jwks_uri, cache_keys=True, timeout=DISCOVERY_TIMEOUT_SECONDS)


def match_claim_rules(
    claims: dict[str, Any],
    claim_rules: list[ClaimRule],
) -> bool:
    """Check token claims against a trust relationship's claim rules.

    Every rule must match. A rule matches when the claim is present and any
    of the rule's values matches it; values support `*` glob wildcards.
    List-valued claims match if any element matches.
    """
    for rule in claim_rules:
        claim_value = claims.get(rule["claim"])
        if claim_value is None:
            return False
        candidates = claim_value if isinstance(claim_value, list) else [claim_value]
        if not any(
            fnmatchcase(str(candidate), pattern)
            for candidate in candidates
            for pattern in rule["values"]
        ):
            return False
    return True


def _has_wildcard(value: str) -> bool:
    return any(character in CLAIM_RULE_WILDCARD_CHARACTERS for character in value)


def _is_exact(rule: ClaimRule) -> bool:
    return not any(_has_wildcard(value) for value in rule["values"])


def _binds_github_identity(rule: ClaimRule) -> bool:
    if rule["claim"] not in github_constants.GITHUB_ACTIONS_OIDC_BINDING_CLAIMS:
        return False
    if rule["claim"] == "repository":
        # `owner/name`: a wildcard in the name still pins the owner.
        return all(
            "/" in value and not _has_wildcard(value.split("/", 1)[0])
            for value in rule["values"]
        )
    return _is_exact(rule)


def get_claim_rules_error(issuer: str, claim_rules: list[ClaimRule]) -> str | None:
    """Explain why claim rules don't pin down who may exchange tokens, if so.

    Audiences are chosen by whoever requests the token, and the instance
    audience and organisation IDs are public, so claim rules are the only
    thing binding a trust relationship to a workload.
    """
    if not claim_rules:
        return "At least one claim rule is required."
    # Wildcards can match any value (`*`, `?*`, `[!x]*`...), so a rule only
    # binds a workload when it pins its identity without them.
    match issuer:
        case github_constants.GITHUB_ACTIONS_OIDC_ISSUER:
            binds_workload = _binds_github_identity
            error = (
                "GitHub Actions trust relationships need a rule on "
                "repository_id, repository_owner_id, repository_owner or "
                "repository that fixes the repository owner, without wildcards."
            )
        case _:
            binds_workload = _is_exact
            error = (
                "At least one claim rule must match exact values, without wildcards."
            )
    if any(binds_workload(rule) for rule in claim_rules):
        return None
    return error
