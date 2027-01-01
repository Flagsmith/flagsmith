---
title: 'FIPS Mode'
description: "How to run Flagsmith's container images against a FIPS 140-3 validated cryptographic module."
sidebar_position: 60
---

If your organisation requires FIPS 140-3 validated cryptography, the Flagsmith API and frontend images can run against
the OpenSSL FIPS provider. The provider ships inside the images but is inactive by default, so standard deployments are
unaffected.

## Enabling FIPS mode

Set `OPENSSL_CONF` to the FIPS configuration bundled in the image:

```yaml
services:
 flagsmith:
  image: flagsmith/flagsmith:latest
  environment:
   OPENSSL_CONF: /etc/ssl/openssl-fips.cnf
```

This activates the FIPS and base providers only. The default provider is deliberately left out, so any attempt to use a
non-approved algorithm fails rather than silently falling back to an unvalidated implementation.

To confirm the setting took effect:

```bash
docker run --rm --env OPENSSL_CONF=/etc/ssl/openssl-fips.cnf --entrypoint python flagsmith/flagsmith:latest \
    -c 'import hashlib; hashlib.md5(b"")'
```

A `ValueError` means FIPS mode is active. If the command succeeds, the configuration has not been applied.

## What is validated

The images build the OpenSSL FIPS provider from the source covered by
[CMVP certificate #5586](https://csrc.nist.gov/projects/cryptographic-module-validation-program/certificate/5586),
unmodified and checksum-pinned at build time. Python's `cryptography` package is compiled against the same system
OpenSSL rather than installed as a pre-built wheel, so it uses the validated module instead of its own bundled copy.

The container itself is not a listed operational environment on that certificate. CMVP porting rules maintain a module's
validation status when it is recompiled from unmodified source, but the affirmation conventionally comes from the module
vendor. This satisfies most enterprise procurement requirements; programmes that mandate a listed operational
environment, such as FedRAMP High, require a vendor-validated platform instead.

## Prerequisites

Your PostgreSQL server must use `scram-sha-256` password authentication, which has been the default since PostgreSQL 14.
MD5 password authentication is not FIPS-approved, and connections fail with `could not encrypt password: unsupported`.
Check your server with:

```sql
SHOW password_encryption;
```

If it reports `md5`, migrate the server to `scram-sha-256` before enabling FIPS mode.

## Known limitations

If you export telemetry over OTLP gRPC, note that `grpcio` statically links its own BoringSSL, so that connection does
not use the validated module. Use the OTLP HTTP exporter if telemetry egress must stay within the FIPS boundary.

MD5 is unavailable for security use. Code that explicitly opts out, such as Django naming database indexes, still works.
If you have built integrations that hash with MD5 for security purposes, they will raise errors.
