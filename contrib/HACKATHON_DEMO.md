# Flag Atlas — hackathon demo (5–7 minutes)

**Recorded demo:** https://www.youtube.com/watch?v=2WFFb54DCnQ  
If the recording predates focus/simulation/canvas-deselect, prefer the live script below.

Prerequisites: self-hosted Flagsmith (`flagsmith-atlas:local` or fork build), org admin API token,
project with **Development** (CommerceLab seed optional).

Branch: `feat/relationship-focus-0ec6`

## 1. Seed realistic prerequisites (optional CommerceLab star pattern)

Flagsmith only allows **one prerequisite level per flag** when creating edges via the API.
Use a hub flag (e.g. `payment_v2`) plus dependents — not illegal multi-hop chains.

```bash
export FLAGSMITH_API_TOKEN='<admin token>'
python3 scripts/flag_atlas_commercelab_demo.py \
  --project-id 1 \
  --environment-key '<Development api key>'
```

## 2. Open the Dependency explorer

1. **Features** → choose **Development**.
2. Click **Dependency explorer**.
3. **Graph** (default): environment topology; **Table** for sort/filter.
4. Mention **Explore** (view), **Edit dependencies** (draft changes), **Simulate** (what-if).

## 3. Graph — Focus and selection

1. Select a hub prerequisite (e.g. `payment_v2`) → details sidebar.
2. **Focus on relationships** — graph shows only direct edges for that feature; exit when done.
3. Click **empty canvas** to clear selection (details return to dependency health summary).
4. **Edit mode**: drag from a node handle to draft a prerequisite edge; **Review changes** → **Apply**.

## 4. Simulation mode (read-only)

1. Switch workspace to **Simulate**.
2. Toggle **configured** on/off for one or more flags (hypothetical only — nothing saved).
3. Show **effective status** and newly blocked / unblocked counts in the sidebar.
4. Say aloud: preview uses **environment-level** configuration only — not identity or segment overrides.

## 5. Per-flag impact panel (optional deep dive)

1. Open hub flag → **Dependencies** tab → **Dependency impact**.
2. **Explore if this flag were disabled** — structural reachability highlight (not live evaluation).

## 6. Limits to mention aloud

- Impact **GET** endpoints do not change configuration; graph **Apply** writes prerequisite edges only.
- Simulation does not run the Flagsmith evaluation engine.
- **Illegal chains** are rejected at create time.

## 7. API spot-check (optional)

```bash
curl -s -H "Authorization: Token $FLAGSMITH_API_TOKEN" \
  "http://127.0.0.1:8000/api/v1/environments/<env-key>/feature-dependency-graph/" | jq '.summary'
```