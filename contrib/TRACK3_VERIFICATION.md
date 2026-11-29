# Track 3 — verification log (2026-11-29)

Branch: `feat/relationship-focus-0ec6`

**Submission demo:** https://www.youtube.com/watch?v=2WFFb54DCnQ (“Flagsmith atlas”, @SouravRajvi-p5t)

## Documentation (Priority 1)

| File | Status |
|------|--------|
| `contrib/PULL_REQUEST_DRAFT.md` | Updated — edit, simulation, focus; Track 3 note |
| `contrib/HACKATHON_DEMO.md` | Updated — graph, edit, focus, simulate walkthrough |
| `docs/docs/managing-flags/dependency-impact.md` | Updated — what changes live config vs preview |

## Automated checks (Priority 2)

| Check | Result |
|-------|--------|
| Frontend `npm run bundledjango` (`ENV=selfhosted`) | **Pass** |
| Frontend Jest (`dependency|environmentDependency|impactPath|impactPanelState`) | **49/49 pass** |
| API unit `tests/unit/features/dependencies/` | **Not run** — `uv sync` needs private CodeArtifact (`flagsmith-private`); conftest imports `boto3` missing in default sync |
| API integration dependency tests | **Not run** — requires `make docker-ready` (influxdb exited on this VM) |
| Browser / Playwright e2e | **Not run** — timeboxed; manual verify against running `flagsmith-atlas:local` |

### Commands used (frontend)

```bash
cd frontend
ENV=selfhosted npm ci
npm run test:unit -- --testPathPatterns='dependency|environmentDependency|impactPath|impactPanelState'
ENV=selfhosted npm run bundledjango
```

### Smoke (live stack)

Against `~/flagsmith-validate` on port 8000:

- `GET /health/readiness/` → 200
- `GET …/feature-dependency-graph/` with admin token → 200 (when `.env` token set)

## Test fixes in this pass

- `dependencySimulation.ts` — `modifiedCount` ignores no-op overrides (matches UI hook).
- `environmentDependencyGraph.test.ts` — empty-state copy.
- `dependencyExplorerFocus.test.ts` — edge visibility predicate + syntax.

## Manual demo checklist (before 8:00 PM IST)

- [ ] Dependency explorer: graph + table
- [ ] Select node → click empty canvas → deselect
- [ ] Focus mode enter / exit
- [ ] Edit mode: draft edge → review → apply (dev env)
- [ ] Simulation: toggle hub off → newly blocked count
- [ ] State aloud: simulation is environment-level only