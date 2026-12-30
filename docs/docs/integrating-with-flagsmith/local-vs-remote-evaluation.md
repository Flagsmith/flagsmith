---
title: Local vs Remote Evaluation
description: Decide whether your server-side SDK should evaluate flags locally or remotely.
sidebar_label: Local vs Remote Evaluation
sidebar_position: 3
---

Server-side SDKs can get your flags in two ways. This guide helps you answer the question: **"Should my server evaluate
flags locally or remotely?"**

- **[Remote evaluation](/integrating-with-flagsmith/sdks/#remote-evaluation):** your code asks the Flagsmith API for
  flags, and the API works out their values.
- **[Local evaluation](/integrating-with-flagsmith/sdks/#local-evaluation):** the SDK downloads your environment's
  configuration and works out the values in memory. It polls Flagsmith for changes.

:::tip Short answer

Start with remote evaluation, which is the default. Switch to local evaluation if waiting for the network is too slow,
if you fetch flags very often, or if your servers need to keep evaluating flags when they can't reach Flagsmith.

:::

## What do you need?

Read the first three rows before the others, because any of them can rule out local evaluation.

| You need to...                                                                             | Use            | Why                                                                                                                                             |
| ------------------------------------------------------------------------------------------ | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Evaluate flags in a browser or mobile app                                                  | **Remote**     | Client-side SDKs only support remote evaluation. Local evaluation would expose data such as your segment rules.                                 |
| Run on AWS Lambda or a similar platform                                                    | **Remote**     | Local evaluation needs a long-lived process. The [Edge Proxy](/performance/edge-proxy) is an alternative.                                       |
| Target users by traits already stored in Flagsmith                                         | **Remote**     | Local evaluation only uses the traits your code passes in.                                                                                      |
| Send data to [analytics integrations](/third-party-integrations#analytics--data-platforms) | **Remote**     | These integrations don't run with local evaluation. [Flag Analytics](/managing-flags/flag-analytics) works with both.                           |
| Pick up a flag change the next time you fetch flags                                        | **Remote**     | With local evaluation, a change can take up to one polling interval to arrive (60 seconds by default).                                          |
| Get flags without waiting for the network                                                  | **Local**      | Once the configuration has loaded, flags are evaluated in memory.                                                                               |
| Keep evaluating flags if Flagsmith is unreachable                                          | **Local**      | The SDK keeps using the last configuration it loaded.                                                                                           |
| Keep user data out of Flagsmith                                                            | **Local**      | Identities and traits stay in your application.                                                                                                 |
| Make fewer API calls                                                                       | **It depends** | Local evaluation only makes fewer calls if you fetch flags often. [Work out your break-even point](#will-local-evaluation-reduce-my-api-calls). |
| None of these, or you're not sure                                                          | **Remote**     | It's simpler to run, and you can switch later.                                                                                                  |

## Will local evaluation reduce my API calls?

Only if your servers fetch flags often enough. The two modes make calls for different reasons:

- **Remote evaluation** makes one call each time your code fetches flags. Reading several flags from the same result
  doesn't make more calls.
- **Local evaluation** makes one call per poll for each SDK instance, even when your application is idle. Polling every
  60 seconds, the default, adds up to 43,200 calls per instance in a 30-day month.

PHP is different: it doesn't poll. With a shared cache, it calls the API when the cached configuration expires. Without
one, it calls the API every time it loads the configuration.

For example, with 20 SDK instances polling every 60 seconds:

| Flag fetches per month | Calls with remote | Calls with local |
| ---------------------- | ----------------- | ---------------- |
| 100,000                | 100,000           | 864,000          |
| 100 million            | 100 million       | 864,000          |

To find your own break-even point, multiply your number of SDK instances by the number of polls each one makes in a
month. That's 43,200 with the default interval. Polling less often lowers that number, but flag changes take longer to
arrive.

## Before you switch to local evaluation

- **Pass every trait your segments use.** Traits stored in Flagsmith aren't used, so if you leave one out, a user can
  get different flags without any error.
- **Check the settings of older environments.** If **Use identity overrides in local evaluation** is off,
  [identity overrides are ignored](/integrating-with-flagsmith/sdks/#for-local-evaluation). You also need
  [consistent hashing](/administration-and-security/platform-configuration/environment-settings#use-consistent-hashing)
  to get the same percentage splits and multivariate variations in both modes.
- **Update your SDK.** An
  [older version](/flagsmith-concepts/segments/segment-rule-operators#minimum-sdk-versions-for-local-evaluation-mode)
  treats a segment rule it doesn't recognise as false, and doesn't warn you.
- **Create one SDK client and reuse it.** Each client downloads the configuration separately. PHP doesn't share memory
  between requests, so it needs a [cache](/integrating-with-flagsmith/sdks/server-side#caching).
- **Set [default flags](/integrating-with-flagsmith/sdks/server-side#managing-default-flags).** The SDK falls back to
  them if its first attempt to load the configuration fails.

When you're ready, create a [server-side environment key](/integrating-with-flagsmith/sdks/#server-side-sdk), keep it
secret, and turn on local evaluation in your
[SDK configuration](/integrating-with-flagsmith/sdks/server-side#configuring-the-sdk).
