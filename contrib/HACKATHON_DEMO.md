# Flag Atlas — hackathon demo (5 minutes)

Prerequisites: self-hosted Flagsmith running, org admin API token, project with **Development**
(and optionally **Staging**) environments.

## 1. Seed realistic prerequisites (star pattern)

Flagsmith only allows **one prerequisite level per flag** when creating edges via the API.
Use a hub flag (e.g. `payment_v2`) plus dependents — not illegal multi-hop chains.

```bash
export FLAGSMITH_API_TOKEN='<admin token>'
python3 scripts/flag_atlas_commercelab_demo.py \
  --project-id 2 \
  --environment-key '<Development api key>'
```

Optional second environment:

```bash
python3 scripts/flag_atlas_commercelab_demo.py \
  --project-id 2 \
  --environment-key '<Staging api key>'
```

## 2. Environment-wide explorer

1. Open **Features** for **CommerceLab Store** (or your demo project).
2. Choose **Development** in the environment selector.
3. Click **Dependency explorer**.
4. Show the table: **Feature → Depends on → Segment** (segment is evidence for the rule, not a separate “flag”).
5. Switch to **Staging** and reopen the modal — edge count may differ if only one env was seeded.

## 3. Per-flag impact panel

1. Open any hub flag (e.g. `payment_v2`) → **Dependencies** tab.
2. Scroll to **Dependent features** (upstream list of direct dependents).
3. Scroll to **Dependency impact** (your contribution).
4. Click **Explore if payment_v2 were disabled** — rows highlight; banner states this is **structural reachability**, not live evaluation.
5. Click a dependent name to jump to that flag’s modal.

## 4. Limits to mention aloud

- Impact APIs are **GET-only** and do not change configuration.
- **Illegal chains** (prerequisite that already has a prerequisite) are rejected at create time; the UI never fabricates transitive edges that were not created.
- **Segment references** and **code reference counts** are contextual evidence, listed separately from dependents.

## 5. API spot-check (optional)

```bash
curl -s -H "Authorization: Token $FLAGSMITH_API_TOKEN" \
  "http://127.0.0.1:8000/api/v1/environments/<env-key>/features/<id>/dependency-impact/" | jq '.limitations,.transitive_dependents'
```