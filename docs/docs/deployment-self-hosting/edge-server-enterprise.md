---
sidebar_label: Edge Server Enterprise
title: Edge Server Enterprise
sidebar_position: 3.5
description: Serve flags close to your applications, using the traits stored in your self-hosted Flagsmith database.
---

:::info Beta

Edge Server Enterprise is in beta. Settings and behaviour may change between releases.

It is only available to self-hosted [Enterprise](/deployment-self-hosting/enterprise-edition) customers.

:::

Edge Server Enterprise serves flags close to your applications, like the [Edge Proxy](/performance/edge-proxy). It can
also read and save identity traits in your Flagsmith database, so your applications don't have to send every trait with
every request.

|                                           | Edge Proxy  | Edge Server Enterprise                                       |
| ----------------------------------------- | ----------- | ------------------------------------------------------------ |
| Evaluates flags without calling Flagsmith | Yes         | Yes                                                          |
| Uses and saves stored traits              | No          | Yes, with [`identity_db`](#stored-traits)                    |
| Finds your environments automatically     | No          | Yes, with an [Edge Server key](#1-create-an-edge-server-key) |
| Reports usage to Flagsmith                | No          | Yes, with an [Edge Server key](#usage-reporting)             |
| Runs identity integrations                | No          | Yes, with an [Edge Server key](#identity-integrations)       |
| Availability                              | Open source | Self-hosted Enterprise, in beta                              |

## Before you start

You need:

- Flagsmith Enterprise 2.301.0 or later.
- Access to the Edge Server Enterprise image. Contact Flagsmith support if you can't pull it.
- To use stored traits, a PostgreSQL Flagsmith database that Edge Server Enterprise can reach.

## Quick start

### 1. Create an Edge Server key

An Edge Server key lets Edge Server Enterprise serve every environment in your organisation, including ones you add
later.

:::info Turn on the feature flag first

The **Edge Server** tab is hidden until you create the `edge_server_keys` flag and turn it on in the Flagsmith project
that controls your own dashboard. If you don't have one yet, follow
[Running Flagsmith on Flagsmith](/deployment-self-hosting/core-configuration/running-flagsmith-on-flagsmith).

:::

As an organisation admin:

1. Go to **Organisation Settings** and select the **Edge Server** tab.
2. Click **Create Key**.
3. Enter a name, and an expiry date if you want one.
4. Click **Create**, then copy the key and store it safely. It is only shown once.

You can edit or revoke keys from the same tab. Servers using a revoked key stop getting flag changes.

### 2. Run the server

Pull the image, replacing `<version>` with the version you want to run. There is no `latest` tag.

```bash
docker pull quay.io/flagsmithofficial/edge-server-enterprise:<version>
```

Then start it with Docker:

```bash
docker run \
    -e API_URL=https://flagsmith.example.com/api/v1 \
    -e PROXY_KEY=<your-edge-server-key> \
    -p 8000:8000 \
    quay.io/flagsmithofficial/edge-server-enterprise:<version>
```

Or with Docker Compose:

```yaml title="compose.yaml"
services:
 edge_server:
  image: quay.io/flagsmithofficial/edge-server-enterprise:<version>
  environment:
   API_URL: https://flagsmith.example.com/api/v1
   PROXY_KEY: <your-edge-server-key>
  ports:
   - '8000:8000'
```

### 3. Check it works

Request your flags, using a client-side environment key:

```bash
curl 'http://localhost:8000/api/v1/flags/' \
    -H 'X-Environment-Key: <your-client-side-environment-key>'
```

Then set the API URL in your Flagsmith SDKs to `http://localhost:8000/api/v1/`.

## Stored traits

Set `identity_db` to evaluate flags with the traits in your Flagsmith database:

```bash
IDENTITY_DB='{"type":"postgres","read_url":"postgres://edge_reader:password@replica:5432/flagsmith","write_url":"postgres://edge_writer:password@primary:5432/flagsmith"}'
```

| Field             | Description                                                                 | Default  |
| ----------------- | --------------------------------------------------------------------------- | -------- |
| `type`            | Database type. Only `postgres` is supported.                                | Required |
| `read_url`        | Where to read traits from. This can be a read replica.                      | Required |
| `write_url`       | Where to save traits. This must be a writable database.                     | Not set  |
| `max_connections` | Maximum connections per server, counted separately for reading and writing. | `10`     |

### Read-only mode

To use stored traits without ever changing your database, leave out `write_url`:

```bash
IDENTITY_DB='{"type":"postgres","read_url":"postgres://edge_reader:password@replica:5432/flagsmith"}'
```

Traits in a request still apply to that request, but nothing is saved: new identities are not created, and traits are
not added, changed or deleted. You only need the `edge_reader` user from [Database permissions](#database-permissions).

### How traits are handled

Saving and deleting only happen when `write_url` is set.

- Traits in the request are combined with the stored ones. If both have the same trait, the request wins.
- New and changed traits are saved in the background, so a read straight afterwards may not include them.
- Sending `null` for a trait deletes it.
- [Transient traits and identities](/flagsmith-concepts/identities#transient-traits) are never saved.
- Traits are not saved if your organisation has turned off storing trait data.
- Traits sent with a client-side key are ignored if the environment doesn't allow clients to set traits.

### If the database is unavailable

- **At startup:** the server does not start.
- **While running:** flags are evaluated using only the traits in the request. Trait changes that can't be saved are
  logged and lost, not retried.

### Database permissions

We recommend separate database users for reading and writing. They only need these permissions:

```sql
GRANT SELECT ON environments_identity, environments_trait TO edge_reader;

GRANT SELECT, INSERT, UPDATE ON environments_identity TO edge_writer;
GRANT SELECT, INSERT, UPDATE, DELETE ON environments_trait TO edge_writer;
```

If saving traits fails with a "permission denied for sequence" error, also run:

```sql
GRANT USAGE ON SEQUENCE environments_identity_id_seq, environments_trait_id_seq TO edge_writer;
```

## Usage reporting

:::note

Requires an Edge Server Enterprise version later than 0.4.1.

:::

With an Edge Server key, the server counts the requests it serves and reports them to Flagsmith every 60 seconds. Change
this with `usage_flush_interval_seconds`.

## Identity integrations

:::note

Requires an Edge Server Enterprise version later than 0.4.1.

:::

With an Edge Server key, Flagsmith runs your identity integrations for the identities the server handles. This happens
in the background, and failed attempts are not retried.

The webhook integration is not supported yet.

## Settings

Use environment variables, a JSON file, or both. Environment variables win. The file is read from `/app/config.json`;
set `CONFIG_PATH` to use a different path.

An environment variable has the same name as its setting, in upper case. Values that aren't plain text are written as
JSON. An environment variable replaces the whole setting, including any nested fields.

```json title="/app/config.json"
{
 "api_url": "https://flagsmith.example.com/api/v1",
 "proxy_key": "<your-edge-server-key>",
 "identity_db": {
  "type": "postgres",
  "read_url": "postgres://edge_reader:password@replica:5432/flagsmith",
  "write_url": "postgres://edge_writer:password@primary:5432/flagsmith"
 },
 "logging": { "log_format": "json" }
}
```

| Setting                                                | Description                                                                                                | Default                                 |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `api_url`                                              | Your Flagsmith API URL. Always set this when self-hosting.                                                 | `https://edge.api.flagsmith.com/api/v1` |
| `proxy_key`                                            | Your [Edge Server key](#1-create-an-edge-server-key).                                                      | Not set                                 |
| `environment_key_pairs`                                | Environments to serve without an Edge Server key: a list of `server_side_key` and `client_side_key` pairs. | `[]`                                    |
| `identity_db`                                          | Database for [stored traits](#stored-traits).                                                              | Not set                                 |
| `api_poll_frequency_seconds`                           | How often to check Flagsmith for changes.                                                                  | `60`                                    |
| `api_poll_timeout_seconds`                             | How long to wait for Flagsmith to respond.                                                                 | `5`                                     |
| `usage_flush_interval_seconds`                         | How often to [report usage](#usage-reporting).                                                             | `60`                                    |
| `allow_origins`                                        | Origins allowed to call the server from a browser.                                                         | `["*"]`                                 |
| `server.host`                                          | Address to listen on.                                                                                      | `0.0.0.0`                               |
| `server.port`                                          | Port to listen on.                                                                                         | `8000`                                  |
| `logging.log_level`                                    | `ERROR`, `WARNING`, `INFO`, `DEBUG` or `TRACE`.                                                            | `INFO`                                  |
| `logging.log_format`                                   | `generic` or `json`.                                                                                       | `generic`                               |
| `health_check.environment_update_grace_period_seconds` | How long the server stays healthy without a successful update. Keep it above `api_poll_frequency_seconds`. | `120`                                   |

## Health checks

| Endpoint                  | Use it for                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `/proxy/health/liveness`  | Checking the server is running.                                                                 |
| `/proxy/health/readiness` | Checking its flags are up to date. Returns `503` before the first update, or if one is overdue. |

These checks do not cover the database used for stored traits.

## Error reporting

Set the `SENTRY_DSN` environment variable to send errors to your own [Sentry](https://sentry.io) project. Set
`SENTRY_ENVIRONMENT` to name the environment; it defaults to `production`. Without `SENTRY_DSN`, nothing is sent.
