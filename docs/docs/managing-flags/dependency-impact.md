---
title: Dependency impact analysis
sidebar_label: Dependency impact
sidebar_position: 21
---

## Overview

Flagsmith records feature prerequisites per environment. **Dependency impact** endpoints provide
**structural analysis**: which other flags may need investigation before changing a prerequisite.

The **Dependency explorer** adds graph and table views, optional **visual editing** of
relationships (draft → review → apply), **focus mode** for one feature’s neighborhood, and
**simulation mode** for a read-only, client-side preview of environment-level on/off changes.

## What changes live configuration

| Surface | Changes production? |
|--------|------------------------|
| Impact APIs (`GET …/dependency-impact/`, `GET …/feature-dependency-graph/`) | No |
| Impact panel “Explore if disabled” | No (highlight only) |
| Explorer **Simulation** mode | No (browser-only hypothetical states) |
| Explorer **Edit dependencies** → Apply | Yes (prerequisite edges via changes API) |

## API

- `GET /api/v1/environments/{environment_api_key}/features/{feature_id}/dependency-impact/`
- `GET /api/v1/environments/{environment_api_key}/feature-dependency-graph/`
- `POST /api/v1/environments/{environment_api_key}/feature-dependency-graph/changes/` — apply
  batched relationship adds/removes (permissions and change requests apply as elsewhere).

Responses describe configuration relationships (segments with `$.flags` conditions), not
guaranteed runtime evaluation.

## Simulation mode

Simulation adjusts **configured enabled** flags in the browser and recomputes effective status
using the same structural rules as the explorer graph. It does **not** evaluate identity overrides,
segment overrides, or multivariate rules.

## Dashboard

1. Open a feature → **Dependencies** tab for per-flag impact.
2. **Features** → **Dependency explorer** for the environment-wide graph or table.
3. Use **Focus on relationships** on a selected feature to narrow the graph.
4. Use **Simulate** to preview blocking before changing prerequisites in **Edit** mode.