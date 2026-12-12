# Togglewar — Track 3 (Flag Atlas on Flagsmith)

**Track:** WeMakeDevs / Togglewar — build on open-source Flagsmith (self-hosted developer tooling).

**Branch:** `feat/relationship-focus-0ec6`  
**Fork:** [Souravrajvi0/flagsmith](https://github.com/Souravrajvi0/flagsmith)  
**Upstream target:** [Flagsmith/flagsmith](https://github.com/Flagsmith/flagsmith)

## Demo video (primary submission link)

**[Flagsmith atlas — YouTube](https://www.youtube.com/watch?v=2WFFb54DCnQ)** (`@SouravRajvi-p5t`)

If the recording predates **Focus**, **Simulation**, or **canvas deselect**, use the live walkthrough below when judging.

---

## What we built (Flag Atlas)

Native **dependency impact** and **environment dependency explorer** for self-hosted Flagsmith:

| Capability | Summary |
|------------|---------|
| Per-flag impact | Direct/transitive dependents, segment references, code reference counts (structural evidence). |
| Environment graph | Live prerequisite topology for one environment (`GET …/feature-dependency-graph/`). |
| Visual editing | Draft → review → apply via `POST …/feature-dependency-graph/changes/` (atomic). |
| Explorer UI | **Features → Dependency explorer** — graph (pan/zoom, minimap) and table views. |
| Focus mode | Show only direct relationships for one selected feature. |
| Simulation | Read-only **environment-level** what-if (configured on/off); not identity/segment evaluation. |
| Impact panel | Feature → **Dependencies** → **Dependency impact** / “Explore if disabled”. |

Product documentation (upstream-style): `docs/docs/managing-flags/dependency-impact.md`.

---

## 5–7 minute live demo script

**Prerequisites:** Self-hosted Flagsmith (`flagsmith-atlas:local` or fork image), org admin API token, a project with **Development** (optional CommerceLab-style seed).

1. **Open explorer** — **Features** → **Development** → **Dependency explorer**. Mention **Explore**, **Edit dependencies**, **Simulate**.
2. **Graph** — Select a hub prerequisite (e.g. `payment_v2` if seeded); open the details sidebar.
3. **Focus** — **Focus on relationships**; exit when done.
4. **Deselect** — Click **empty canvas** to clear selection (sidebar returns to dependency health summary).
5. **Edit** — Drag from a node handle to draft an edge → **Review changes** → **Apply** (dev environment only).
6. **Simulate** — Switch to **Simulate**; toggle configured on/off; show effective status and blocked/unblocked counts. State aloud: **environment-level only**, not live engine or identity overrides.
7. **Optional** — Per-flag **Dependencies** tab → **Dependency impact**.

**Say aloud (limits):**

- Impact **GET** APIs do not change configuration; graph **Apply** writes prerequisites only.
- Simulation does not run the Flagsmith evaluation engine.
- Illegal prerequisite chains are rejected at create time (one level when creating via API).

**API spot-check:**

```bash
export FLAGSMITH_API_TOKEN='<admin token>'
curl -s -H "Authorization: Api-Key $FLAGSMITH_API_TOKEN" \
  "http://127.0.0.1:8000/api/v1/environments/<env-api-key>/feature-dependency-graph/" \
  | jq '.summary'
```

---

## Problem → solution (short, for judges)

**Problem:** Growing flag sets make prerequisite and downstream risk hard to see before a change.

**Solution:** Environment-wide topology, transactional batch edits, structural impact analysis, and a read-only simulation layer for planning — integrated into the existing Flagsmith dashboard and APIs.

---

## Verification log

| Check | Result (latest on branch) |
|-------|---------------------------|
| Frontend Jest (dependency / explorer suites) | **Pass** (19 tests in targeted pattern; broader dependency-related suites previously 49/49) |
| `ENV=selfhosted npm run bundledjango` | **Pass** (warnings only) |
| API `tests/unit/features/dependencies/` + integration | **195 passed**, 36 skipped (`make test opts='…'`) |
| Live smoke `feature-dependency-graph`, `/health/readiness` | **200** when stack + token configured |
| `npm run typecheck` | Fails on **unrelated** pre-existing frontend files (not introduced by Flag Atlas) |
| Playwright e2e | Not run (timeboxed); manual verify against running stack |

**Frontend commands:**

```bash
cd frontend
ENV=selfhosted npm ci   # or npm install per your setup
npm run test:unit -- --testPathPatterns='dependencySimulation|environmentDependency|impactPath|impactPanelState|dependencyExplorerFocus'
ENV=selfhosted npm run bundledjango
```

**API commands:**

```bash
cd api
make docker-ready
make test opts='tests/unit/features/dependencies/ tests/integration/features/dependencies/ -n0 -q'
```

---

## Key implementation paths

- Backend: `api/features/dependencies/` (`views`, `services`, `types`, `serializers`)
- URLs: `api/environments/urls.py`
- Explorer UI: `frontend/web/components/pages/features/components/EnvironmentDependencyExplorerModal.tsx`, `EnvironmentDependencyGraphSvg.tsx`
- OpenAPI: `openapi.yaml` — `feature-dependency-graph`, `…/changes/`, `…/dependency-impact/` (surgical update; full `make generate-full-openapi` still reformats the whole file)

---

## Track 3 criteria mapping

| Criteria | How Flag Atlas addresses it |
|----------|------------------------------|
| Build on OSS Flagsmith | Self-hosted UI + Core API extensions; no separate SaaS product. |
| Developer experience | Graph/table explorer, impact panel, documented APIs. |
| Integrations / tooling | Uses existing token auth and environment APIs; optional CommerceLab demo context. |
| Upstream contribution | Branch cleaned for upstream review; product doc in `docs/`; hackathon materials kept in this file only. |

An upstream PR to Flagsmith/flagsmith is **aligned** with the project but **not** a stated requirement of Track 3.

---

## Manual checklist (before presenting)

- [ ] Dependency explorer: graph + table
- [ ] Select node → empty canvas → deselect
- [ ] Focus mode enter / exit
- [ ] Edit: draft edge → review → apply (dev env)
- [ ] Simulation: toggle hub off → newly blocked count
- [ ] State: simulation is environment-level only
- [ ] Demo video linked: https://www.youtube.com/watch?v=2WFFb54DCnQ

---

## Draft upstream PR summary (not opened from this doc)

**Title:** feat: environment dependency explorer, impact analysis, and batched graph changes

**Testing:** API dependency unit/integration tests; frontend unit tests; `bundledjango` for self-hosted bundle.

**Limitations:** Structural impact only; simulation is client-side environment configured state; prerequisite chain rules unchanged; OpenAPI updated incrementally pending maintainer full regen if desired.