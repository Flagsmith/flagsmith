---
title: Dependency impact and explorer
sidebar_label: Dependency impact
sidebar_position: 21
---

## Overview

Flagsmith records **feature prerequisites** per environment. At evaluation time, **identity
overrides take absolute precedence** over prerequisites; where no override applies, a dependent
flag is effectively enabled only when its prerequisites are satisfied. This documentation
extends that model with **read-only structural analysis**, an **environment dependency explorer**,
and optional **visual editing** of prerequisite edges.

Nothing here replaces the evaluation engine or identity/segment overrides. It helps teams
see topology, plan prerequisite changes, and preview **environment-level** blocking before
applying configuration.

## Prerequisite rules (unchanged)

Flagsmith’s existing rules still apply:

- Prerequisites are **per environment**, stored as segment rules with `$.flags` conditions.
- When creating edges via the API, **nested chains are not allowed**: a flag that is already
  a dependent cannot be used as another flag’s prerequisite (one prerequisite “level” in
  practice).
- Invalid edges (cycles, duplicates, illegal nesting) are **rejected** by the server; the
  explorer does not invent relationships that were never persisted.

## Dependency impact analysis

Per-flag **impact analysis** answers: “If I change this flag, which other flags are
structurally linked?”

- **Direct dependencies** and **direct dependents** from live configuration.
- **Transitive dependents** with path evidence (configuration reachability, not simulated
  runtime).
- **Referencing segments** and **code reference counts** as supporting context (not separate
  configuration dependencies).

Open a feature → **Dependencies** tab → **Dependency impact**. Use **Explore if this flag
were disabled** to highlight downstream dependents in the panel (preview only).

## Environment dependency explorer

From **Features**, open **Dependency explorer** for the selected environment.

### Views

| View | Purpose |
|------|---------|
| **Graph** | Pan/zoom canvas, minimap, node selection, relationship focus |
| **Table** | Sort and filter relationships for review and export-style analysis |

### Workspace modes

| Mode | Behaviour |
|------|-----------|
| **Explore** | View topology; add flags from the palette to the canvas without creating relationships |
| **Edit dependencies** | Draft add/remove/reconnect edges; review batched changes; **Apply** writes directly when change requests are off (`MANAGE_SEGMENT_OVERRIDES`). When **Feature Change Requests** are required for environment edits, dependency applies must go through an open change request—the explorer’s **Edit** mode is read-only for graph writes in that configuration unless a change request context is wired |
| **Simulate** | Read-only what-if on **configured** on/off states in the browser |

Switching modes does not apply draft edits until you explicitly apply them.

### Visual relationship editing

In **Edit dependencies**:

1. Draft changes on the graph (connect handles, remove edges, reconnect prerequisite ends).
2. **Review changes** shows the pending batch.
3. **Apply** calls the transactional changes API (all removals, then all additions).
4. **Discard** drops the draft; flags created from the explorer remain in the project.

Permissions match other dependency management: `MANAGE_SEGMENT_OVERRIDES` for direct applies,
or `CREATE_CHANGE_REQUEST` (and change-request edit permissions) when applying inside an open
change request.

### Relationship Focus mode

Select a feature and choose **Focus on relationships** to show only its **direct** prerequisite
and dependent edges. Exit focus to return to the full graph layout.

### Simulation mode (read-only)

**Simulate** lets you toggle hypothetical **environment configured** states for flags. The UI
recomputes effective status and blocking using the same structural rules as the graph.

**Limitations:**

- Does **not** call the live evaluation API.
- Does **not** model identity overrides, segment overrides, or multivariate rules.
- Does **not** persist; leaving simulation or refreshing restores live data.

Use simulation to reason about blocking before editing prerequisites in **Edit** mode.

### Selection

Click a node or edge for details in the sidebar. Click **empty canvas** to clear selection.

## What changes live configuration

| Surface | Persists changes? |
|--------|---------------------|
| `GET …/dependency-impact/` | No |
| `GET …/feature-dependency-graph/` | No |
| Impact panel highlight | No |
| Explorer **Simulation** | No |
| Explorer **Edit** → **Apply** | Yes (prerequisite edges) |
| Per-flag `POST/DELETE …/dependencies/{prerequisite_id}/` | Yes (existing API) |

## API

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `…/features/{feature_id}/dependency-impact/` | Structural impact for one feature |
| `GET` | `…/feature-dependency-graph/` | Full graph, feature states, summary |
| `POST` | `…/feature-dependency-graph/changes/` | Batch remove then add edges |
| `GET/POST/DELETE` | `…/features/{feature_id}/dependencies/…` | Existing per-edge management |

Optional query parameter `change_request` applies when environment workflow and v2 feature
versioning are enabled (same pattern as other dependency endpoints).

## Permissions and change requests

- **Read** endpoints require environment read access.
- **Apply** and single-edge writes require `MANAGE_SEGMENT_OVERRIDES`, or change-request edit
  permissions (including `CREATE_CHANGE_REQUEST` where applicable) when applying inside an open
  change request.
- Committed or approved change requests reject further dependency mutations until reopened
  per workflow rules.

Validation and refusal responses match existing dependency APIs (`DependencyConflictDetail`
for illegal edges, transactional batch failure with operation index).