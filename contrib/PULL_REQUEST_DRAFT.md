# Draft PR — feat: Add feature flag dependency explorer

## Problem

As feature flag configurations grow, understanding prerequisites and downstream effects before
disabling or removing a flag is difficult. Teams need a read-only way to see environment-wide
prerequisite edges and the structural impact of turning a flag off.

## Solution

This PR adds:

- **Dependency impact API** — transitive dependents and context for a single flag in one environment.
- **Environment dependency graph API** — all prerequisite edges in an environment for the explorer.
- **Impact analysis panel** on the Dependencies tab (read-only simulation, no live evaluation).
- **Dependency explorer modal** on the Features page with graph + table views.

## Test plan

- [ ] Seed CommerceLab-style prerequisites via `scripts/flag_atlas_commercelab_demo.py`
- [ ] Open Features → Dependency explorer (Development and Staging)
- [ ] Open hub flag → Dependencies → Dependency impact → explore disable simulation
- [ ] `npm run test:unit` for impact/explorer helpers; API integration tests under `api/tests/.../dependencies/`

## Limitations (documented)

- Impact is structural reachability only; segment targeting and runtime evaluation are unchanged.
- No nested prerequisite chains beyond what Flagsmith allows at create time.
