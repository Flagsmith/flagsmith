# Contributing Guide

We're always looking to improve this project, and we welcome your participation! Flagsmith accepts contributions via GitHub pull requests (PRs). This guide is intended to help ensure the success of your contribution.

## Create an issue

Before opening a PR, [create an issue](https://github.com/Flagsmith/flagsmith/issues/new/choose) describing your problem or feature request, and wait for a maintainer to confirm that we want the change. We may close PRs for work we haven't agreed to.

You can submit a PR directly for spelling mistakes and small documentation fixes.

Be sure to search for an existing issue first, and check that no open PR already covers it.

If the same change affects several repositories, open one issue that lists them and start with one PR. We'll agree on the approach there before you open the others.

We don't accept outside PRs on billing, telemetry or private code. If one of these affects you, open an issue instead.

## Find an issue

If you are prepared to contribute but are uncertain as to how, consider narrowing your search with issue filters. For instance:
- [is:issue state:open type:Bug no:assignee](https://github.com/Flagsmith/flagsmith/issues?q=is%3Aissue%20state%3Aopen%20type%3ABug%20no%3Aassignee) includes all current bugs.
- [is:issue state:open label:"good first issue" no:assignee](https://github.com/Flagsmith/flagsmith/issues?q=is%3Aissue%20state%3Aopen%20label%3A%22good%20first%20issue%22%20no%3Aassignee) lists issues we think are good for newcomers. These are already confirmed.

## Submit a PR

1. The target branch should always be set to `main`, unless otherwise asked in the respective issue.
1. Link the issue, and keep the PR to one change. If it's getting large, agree on how to split it in the issue first.
1. Add or update tests when behaviour changes.
1. Say what you changed and how you tested it. Add a screenshot or recording for UI changes.
1. Write the title as a [Conventional Commit](https://www.conventionalcommits.org), for example `fix: handle empty segment names`.
1. If we ask for changes and don't hear back, we may close the PR. Comment when you're ready to continue and we'll reopen it. We'll always tell you why we closed a PR.
1. An approved PR is eventually merged into `main`. Documentation changes will get deployed immediately afterwards. Your frontend changes will get deployed to SaaS, and you can expect both backend and frontend changes to be included in the next release.

## Using AI

AI tools are welcome. You are responsible for what you submit:

- Run and test the change yourself.
- Be ready to explain what it does and why.
- Write issues, PR descriptions and replies in your own words. Using AI to translate is fine.
- Tell us in the PR how it was made: which tools or agents you used, and for what. For example, "Claude Code wrote the fix and the tests, I reviewed them and tested it locally", or "No AI".

Disclosing AI use is never a reason to close a PR. It tells reviewers where to look more closely.

We close PRs opened by autonomous agents with nobody behind them.

## Report a security issue

Report security issues privately to support@flagsmith.com, never in a public issue or PR.
