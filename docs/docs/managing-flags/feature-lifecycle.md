---
title: Feature Lifecycle
sidebar_label: Feature Lifecycle
sidebar_position: 7
---

As a good practice, feature flags should not live forever.

Most of the time, the ultimate goal of a feature flag is to help serve new software to audiences in a controlled way,
for example with [percentage rollouts](/managing-flags/rollout/rollout-by-percentage). Once the feature is fully rolled
out, the feature flag can be safely removed.

Feature Lifecycle highlights features at each stage of the development and release process, making it easier to spot
feature flags that should be removed: first from the code, then from Flagsmith. Find it under **Lifecycle** in your
project's navigation.

![The Lifecycle tab, with the stages menu and the list of stale features](/img/managing-flags/feature-lifecycle/stale-features.png)

## The stages of a feature flag

Within its life, and in the Lifecycle tab, a feature flag goes through these stages:

- `New`: Created in Flagsmith, but not in the code yet. Becomes `Live` once a code scan finds it.
- `Live`: In the code and still being rolled out. Nothing to do.
- `Permanent`: Meant to stay, e.g. a kill switch. Never flagged for clean-up.
- `Stale`: Still in the code, but [untouched for a while](#how-flagsmith-detects-stale-flags).
- `To Monitor`: Gone from the code, but still being evaluated, e.g. by an older release of the application. Wait before
  deleting.
- `To Remove`: Gone from the code and no longer evaluated. Safe to delete from Flagsmith.

```mermaid
flowchart LR
    New -->|found in code| Live
    Live -->|no changes for a while| Stale
    Live -->|permanent tag| Permanent
    Stale -->|removed from code| Monitor[To Monitor]
    Monitor -->|evaluations stop| Remove[To Remove]
```

## How to set up

Make sure you set up [Code References](/managing-flags/code-references). Flagsmith does not have access to your
codebase, and only keeps track of where feature flags are referenced (file names and line numbers).

SDKs evaluating feature flags must also enable [Flag Analytics](/managing-flags/flag-analytics), so that Flagsmith knows
about per-feature usage.

The `Stale`, `To Monitor` and `To Remove` stages rely on [stale flag detection](#how-flagsmith-detects-stale-flags),
available on the **Scale-up** and **Enterprise** plans. It only sees changes made in environments with
[Feature Versioning](/managing-flags/feature-versioning) enabled, so enable it in every environment where a change
should count.

:::note Self-hosted

Self-hosted installations of Flagsmith also need to ensure Flag Analytics is available on the API side. See
[Environment Variables](/deployment-self-hosting/core-configuration/environment-variables).

:::

## How Flagsmith detects stale flags

A feature is considered stale when **no change has been made to it**, in any environment with
[Feature Versioning](/managing-flags/feature-versioning) enabled, for more than the threshold configured on the project
(30 days by default). Changes made in other environments are not taken into account.

Stale features are automatically given the `Stale` tag, shown in orange with an alarm icon. The tag belongs to the
feature, so it shows in every environment. Changing the feature in an environment with
[Feature Versioning](/managing-flags/feature-versioning) enabled removes it.

![The Stale tag displayed against features in the Features list](/img/managing-flags/feature-lifecycle/flag-list-stale.png)

### Changing the threshold

The threshold is set per project. Pick a value that matches your release cadence: long enough to leave flags in active
use alone, short enough to catch abandoned ones.

1. Go to **Project Settings** and open the **General** tab.
2. Under **Stale Flag Detection**, set **Mark as stale after** to the number of days you want.
3. Click **Update** to save.

![The Stale Flag Detection setting in Project Settings](/img/managing-flags/feature-lifecycle/stale-flag-threshold.png)

### Excluding flags from stale detection

Some flags are meant to stay for as long as the application does, e.g. kill switches. To keep one from being marked as
stale, give it a [permanent tag](/managing-flags/tagging): any tag created with **Is permanent?** enabled, whatever its
label. Features with a permanent tag are also protected from accidental deletion.
