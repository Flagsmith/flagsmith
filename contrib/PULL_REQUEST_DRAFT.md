# Draft PR — feat: Add feature flag dependency explorer

## Problem

As feature flag configurations grow, understanding prerequisites and downstream effects before
changing a flag is difficult. Flagsmith stores prerequisites per environment, but developers
needed transitive paths and an environment-level view.

## Proposed solution

Native, read-only dependency impact analysis:

- Per-flag `dependency-impact` API with direct and transitive dependents, segment references,
  and code reference counts (evidence only).
- Environment-wide `feature-dependency-graph` API.
- **Dependencies** tab impact panel and **Features → Dependency explorer** modal.

## Testing

```bash
cd api
make docker-ready
make test opts='tests/unit/features/dependencies/test_impact_analysis.py \
  tests/integration/features/dependencies/test_dependency_impact.py \
  tests/integration/features/dependencies/test_dependency_impact_validation.py \
  tests/integration/features/dependencies/test_dependency_graph.py -n0'
cd ../frontend && npm run test:unit -- \
  --testPathPatterns='impactPath.test|impactPanelState.test|environmentDependencyGraph.test'
```

Demo walkthrough: `contrib/HACKATHON_DEMO.md`

## Limitations

- Structural analysis only; does not simulate evaluation or identity overrides.
- Product rules currently restrict prerequisite chains to one level when creating deps via API.
- Code references are usage evidence, not configuration dependencies.

## Follow-up

- Graph visualisation (optional library).
- Environment comparison views.
- Behavioural impact using the Flagsmith evaluation engine.