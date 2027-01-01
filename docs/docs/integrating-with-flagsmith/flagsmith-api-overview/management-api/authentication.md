---
title: Authentication
sidebar_label: Authentication
---

To interact with the Management API, you need to authenticate your requests using an API Token associated with your
Organisation, or a short-lived access token obtained through an [OIDC trust relationship](#oidc-trust-relationships).

:::info

Granular permissions for your API tokens and OIDC trust relationships require an
[Enterprise or Scale-Up subscription](https://flagsmith.com/pricing).

:::

## Generating an API Token

You can generate an API Token from the **Organisation Settings** page in the Flagsmith dashboard.

1. Click on your Organisation name in the top navigation panel.
2. Go to the **API Access** tab.
3. Click **Create API Key**.

Give your key a descriptive name so you can remember what it's used for.

## Using the API Token

Once you have your token, you need to include it in your API requests as an `Authorization` header. The token should be
prefixed with `Api-Key`.

```bash
Authorization: Api-Key <API TOKEN FROM ORGANISATION PAGE>
```

An API token acts with the permissions selected when it was created: either full organisation admin — able to manage all
projects within that organisation — or a set of RBAC roles. Be sure to keep it secure and never expose it in client-side
applications.

For SaaS customers, the base URL for the Management API is `https://api.flagsmith.com/`. If you are self-hosting, you
will need to use your own API URL.

## OIDC trust relationships

Trust relationships let a workload that already has an OIDC identity — for example, a GitHub Actions job — call the
Management API without any stored secrets. The workload exchanges its OIDC token for a short-lived Flagsmith access
token, in the same way cloud providers implement workload identity federation.

### Configuring a trust relationship

1. Click on your Organisation name in the top navigation panel.
2. Go to the **API Access** tab.
3. Under **Trust relationships**, click **Add trust relationship** and pick a provider.

#### GitHub Actions

The GitHub Actions form asks for a repository and, optionally, a GitHub environment and a workflow filename:

- **Repository**: with the Flagsmith GitHub integration installed, pick the repository from a list — the trust
  relationship then pins the repository's ID. Without the integration, type the owner and name.
- **GitHub environment**: if set, tokens must carry the matching `environment` claim, so the workflow job must run in
  that GitHub environment.
- **Workflow filename**: if set, tokens must come from that workflow file — matched via the `workflow_ref` claim —
  regardless of branch or tag.
- **Is admin / roles**: the permissions granted to exchanged tokens — either full organisation admin, or a set of RBAC
  roles, exactly as with Master API Keys.

The form shows a ready-made workflow snippet reflecting your configuration.

#### Other OIDC providers

The freeform option supports any OIDC identity provider, such as GitLab CI or Kubernetes:

- **Trusted issuer URL**: the OIDC issuer. The issuer must serve OIDC discovery metadata over HTTPS.
- **Claim matching rules**: claims the token must match. At least one rule is required, and it must identify your
  workload, for example a GitLab `project_id`. Values support `*` wildcards, but a value of only `*` is rejected. A rule
  matches if any of its values match, and all rules must match.
- **Is admin / roles**: as above.

Configure your provider to issue tokens whose audience (`aud` claim) is your Flagsmith API URL, e.g.
`https://api.flagsmith.com`, without a trailing slash or `/api/v1/`.

### Exchanging a token

`POST /api/v1/auth/oidc/token/` with the OIDC token and your organisation ID in the request body:

```bash
curl -X POST 'https://api.flagsmith.com/api/v1/auth/oidc/token/' \
  -H 'Content-Type: application/json' \
  -d '{"token": "<OIDC TOKEN>", "organisation": <ORGANISATION ID>}'
```

The token's audience must be the API URL, here `https://api.flagsmith.com`.

:::note Self-hosting

Set the API's `FLAGSMITH_API_URL` environment variable to the public URL of your API, e.g.
`https://flagsmith.example.com`, without `/api/v1/`.

Replace `https://api.flagsmith.com` with the same URL in the examples above and in your workflows. The token's audience
must match it exactly, including the scheme and any port.

:::

:::caution

Exchanges without `organisation` are deprecated.

:::

A successful exchange returns a short-lived access token:

```json
{
 "access_token": "<ACCESS TOKEN>",
 "token_type": "Bearer",
 "expires_in": 3600
}
```

Use it as a bearer token on Management API requests:

```bash
Authorization: Bearer <ACCESS TOKEN>
```

Access tokens expire after one hour by default. Deleting a trust relationship, or changing its roles, applies to
already-issued tokens immediately. Exchanged tokens cannot manage API keys or trust relationships.
