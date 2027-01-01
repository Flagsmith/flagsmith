# Asymmetric algorithms accepted on inbound external OIDC tokens.
ALLOWED_SIGNING_ALGORITHMS = ["RS256", "ES256"]

# `token_type` claim value distinguishing minted access tokens from any other
# HS256 JWT signed with SECRET_KEY (e.g. simplejwt sliding cookie tokens).
ACCESS_TOKEN_TYPE = "trust_relationship"

DISCOVERY_TIMEOUT_SECONDS = 5

GITHUB_ACTIONS_ISSUER = "https://token.actions.githubusercontent.com"

# Claims that tie a GitHub Actions token to a repository or its owner. The
# instance audience is public and anyone can mint a token carrying it, so a
# GitHub trust relationship must constrain at least one of these.
GITHUB_BINDING_CLAIMS = (
    "repository_id",
    "repository_owner_id",
    "repository",
    "repository_owner",
)

# Characters `fnmatch` treats as pattern syntax in claim rule values.
CLAIM_RULE_WILDCARD_CHARACTERS = frozenset("*?[")
