# Draft PR — feat: Flag Atlas (dependency explorer)

Branch: `feat/relationship-focus-0ec6` · tip: `e2e3c10c5` (or latest on branch)

**Demo video:** https://www.youtube.com/watch?v=2WFFb54DCnQ

## Problem

As feature flag configurations grow, understanding prerequisites and downstream effects before
changing a flag is difficult. Flagsmith stores prerequisites per environment, but developers
needed transitive visibility, environment-wide topology, and a safe way to edit relationships
without leaving the dashboard.

## Proposed solution

**Flag Atlas** — native dependency analysis and exploration in self-hosted Flagsmith:

- Per-flag `dependency-impact` API with direct and transitive dependents, segment references,
  and code reference counts (evidence only).
- Environment-wide `feature-dependency-graph` API.
- **Transactional apply** via `POST …/feature-dependency-graph/changes/` (draft → review → apply in UI).
- **Dependencies** tab impact panel and **Features → Dependency explorer** modal.
- **Graph** view: pan/zoom, minimap, drag-to-connect in Edit mode, palette, create flags from explorer.
- **Table** view for analysis and filtering.
- **Focus mode** on the graph: direct relationships for one feature.
- **Simulation mode** (read-only): client-side **environment-level** preview of configured
  on/off changes and effective status/blocking — not identity or segment override evaluation.

## Testing

```bash
cd api
make docker-ready
make test opts='tests/unit/features/dependencies/ \
  tests/integration/features/dependencies/ -n0'
cd ../frontend && npm run test:unit -- \
  --testPathPatterns='dependency|environmentDependency|impactPath|impactPanelState'
```

Production bundle (matches Docker image):

```bash
cd frontend && ENV=selfhosted npm run bundledjango
```

Demo walkthrough: `contrib/HACKATHON_DEMO.md`

## Limitations

- **Impact APIs** remain structural analysis; they do not call the live evaluation engine.
- **Simulation** only adjusts **environment configured** states in the browser; identity overrides
  and segment rules are not simulated.
- Product rules still restrict prerequisite chains to one level when creating deps via the core API.
- Code references are usage evidence, not configuration dependencies.

## Upstream / hackathon note

Track 3 (WeMakeDevs) targets **build on open-source Flagsmith** — self-hosted, developer tooling,
integrations. An upstream PR is helpful but **not** a stated requirement of the track criteria.