---
title: Dependency impact analysis
sidebar_label: Dependency impact
sidebar_position: 21
---

## Overview

Flagsmith already records feature prerequisites per environment. The dependency impact
endpoints and UI layers add **read-only structural analysis** so you can see which other
flags may need investigation before changing a prerequisite.

Nothing in this flow changes live configuration.

## API

- `GET /api/v1/environments/{environment_api_key}/features/{feature_id}/dependency-impact/`
- `GET /api/v1/environments/{environment_api_key}/feature-dependency-graph/`

Responses describe configuration relationships (segments with `$.flags` conditions), not
guaranteed runtime evaluation. Identity overrides are out of scope for structural impact.

## Dashboard

1. Open a feature in your environment and select the **Dependencies** tab.
2. Use **Explore if this flag were disabled** to highlight downstream dependents and paths.
3. On the **Features** page, open **Dependency explorer** for an environment-wide list.