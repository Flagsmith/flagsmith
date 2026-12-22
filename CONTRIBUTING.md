# Contributing to Flagsmith

Thanks for helping to improve Flagsmith. This guide applies to every Flagsmith repository that doesn't have its own.

Two things matter most to us: that we agreed the change is needed, and that you understand the change you're submitting.

## Before you write code

1. **Search the existing issues**, open and closed. If yours isn't there, open one in the repository it affects.
2. **Wait for a maintainer to confirm** that we want the change. We may close pull requests (PRs) for work we haven't agreed to.
3. **Check that no open PR already covers it.**

**Same change in several repositories?** Open one issue that lists them, and start with one PR. We'll agree on the approach there before you open the others.

Typos and small documentation fixes don't need an issue. Go straight to a PR.

New here? Start with a [good first issue](https://github.com/search?q=org%3AFlagsmith+is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22+no%3Aassignee&type=issues). Those are already confirmed.

## What makes a good issue

- **Bug:** what happened, what you expected, the steps to reproduce it, and how you run Flagsmith (SaaS or self-hosted, and which version).
- **Feature:** the problem you're trying to solve and how you work around it today.

## What we don't take

We don't accept outside PRs on billing, telemetry or private code. If one of these affects you, open an issue instead.

## Opening a PR

- Link the issue.
- Keep it to one change. If it's getting large, agree on how to split it in the issue first.
- Add or update tests when behaviour changes.
- Say what you changed and how you tested it. Add a screenshot or recording for UI changes.
- Write the title as a [Conventional Commit](https://www.conventionalcommits.org), for example `fix: handle empty segment names`.

Setup, tests and code style are in each repository's `README.md`.

## Using AI

AI tools are welcome. You are responsible for what you submit:

- Run and test the change yourself.
- Be ready to explain what it does and why.
- Write issues, PR descriptions and replies in your own words. Using AI to translate is fine.
- Tell us in the PR how it was made: which tools or agents you used, and for what. For example, "Claude Code wrote the fix and the tests, I reviewed them and tested it locally", or "No AI".

Disclosing AI use is never a reason to close a PR. It tells reviewers where to look more closely.

We close PRs opened by autonomous agents with nobody behind them.

## After you open a PR

A maintainer will review it and may ask for changes. If we don't hear back, we may close it. Comment when you're ready to continue and we'll reopen it.

A closed PR isn't a judgement of your work. We'll tell you why we closed it.

## Security

Report security issues privately to support@flagsmith.com, never in a public issue or PR.
