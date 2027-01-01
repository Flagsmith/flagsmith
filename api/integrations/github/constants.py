from enum import Enum

GITHUB_API_URL = "https://api.github.com/"
GITHUB_API_VERSION = "2022-11-28"

LINK_FEATURE_TITLE = """**Flagsmith feature linked:** `%s`
Default Values:\n"""
FEATURE_TABLE_HEADER = """| Environment | Enabled | Value | Last Updated (UTC) |
| :--- | :----- | :------ | :------ |\n"""
FEATURE_TABLE_ROW = "| [%s](%s) | %s | %s | %s |\n"
LINK_SEGMENT_TITLE = "Segment `%s` values:\n"
UNLINKED_FEATURE_TEXT = "**The feature flag `%s` was unlinked from the issue/PR**"
UPDATED_FEATURE_TEXT = "**Flagsmith Feature `%s` has been updated:**\n"
FEATURE_UPDATED_FROM_GHA_TEXT = (
    "**Flagsmith Feature `%s` has been updated from GHA:**\n"
)
DELETED_FEATURE_TEXT = "**The Feature Flag `%s` was deleted**"
DELETED_SEGMENT_OVERRIDE_TEXT = (
    "**The Segment Override `%s` for Feature Flag `%s` was deleted**"
)
FEATURE_ENVIRONMENT_URL = "%s/project/%s/environment/%s/features?feature=%s&tab=%s"
GITHUB_API_CALLS_TIMEOUT = 10

GITHUB_ACTIONS_OIDC_ISSUER = "https://token.actions.githubusercontent.com"
# Claims that tie a GitHub Actions OIDC token to a repository or its owner.
GITHUB_ACTIONS_OIDC_BINDING_CLAIMS = (
    "repository_id",
    "repository_owner_id",
    "repository",
    "repository_owner",
)

CLEANUP_ISSUE_TITLE = "Remove stale feature flag: %s"
CLEANUP_ISSUE_BODY = """\
We need to clean up feature flag usage in the code.
Our goal is to delete references of the "%s" feature.
We need to delete the feature flag check so that the code path \
is no longer guarded by the feature flag.
These are the occurrences of this feature flag in this repository:
%s"""

GITHUB_TAG_COLOR = "#838992"
GITHUB_FLAGSMITH_LABEL = "Flagsmith Flag"
GITHUB_FLAGSMITH_LABEL_DESCRIPTION = (
    "This GitHub Issue/PR is linked to a Flagsmith Feature Flag"
)
GITHUB_FLAGSMITH_LABEL_COLOR = "6633FF"


class GitHubEventType(Enum):
    FLAG_UPDATED = "FLAG_UPDATED"
    FLAG_DELETED = "FLAG_DELETED"
    FLAG_UPDATED_FROM_GHA = "FLAG_UPDATED_FROM_GHA"
    FEATURE_EXTERNAL_RESOURCE_ADDED = "FEATURE_EXTERNAL_RESOURCE_ADDED"
    FEATURE_EXTERNAL_RESOURCE_REMOVED = "FEATURE_EXTERNAL_RESOURCE_REMOVED"
    SEGMENT_OVERRIDE_DELETED = "SEGMENT_OVERRIDE_DELETED"


class GitHubTag(Enum):
    PR_OPEN = "PR Open"
    PR_MERGED = "PR Merged"
    PR_CLOSED = "PR Closed"
    PR_DRAFT = "PR Draft"
    PR_DEQUEUED = "PR Dequeued"
    ISSUE_OPEN = "Issue Open"
    ISSUE_CLOSED = "Issue Closed"


github_tag_description = {
    GitHubTag.PR_OPEN.value: "This feature has a linked PR open",
    GitHubTag.PR_MERGED.value: "This feature has a linked PR merged",
    GitHubTag.PR_CLOSED.value: "This feature has a linked PR closed",
    GitHubTag.PR_DRAFT.value: "This feature has a linked PR draft",
    GitHubTag.PR_DEQUEUED.value: "This feature has a linked PR dequeued",
    GitHubTag.ISSUE_OPEN.value: "This feature has a linked issue open",
    GitHubTag.ISSUE_CLOSED.value: "This feature has a linked issue closed",
}
