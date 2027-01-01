# Your usual Flagsmith release produces of a number of shippable Docker images:

# - Private cloud: API, Unified
# - SaaS: API
# - Open Source: API, Frontend, Unified

# This Dockerfile is meant to build all of the above via composable, interdependent stages.
# The goal is to have as DRY as possible build for all the targets.

# Usage Examples

# Build an Open Source API image:
# $ docker build -t flagsmith-api:dev --target oss-api .

# Build an Open Source Unified image:
# (`oss-unified` stage is the default one, so there's no need to specify a target stage)
# $ docker build -t flagsmith:dev .

# Build a SaaS API image:
# $ CODEARTIFACT_TOKEN=$(aws codeartifact get-authorization-token --domain flagsmith-production \
#     --domain-owner 084060095745 --region eu-west-2 --query authorizationToken --output text) \
#   docker build -t flagsmith-saas-api:dev --target saas-api \
#     --secret="id=sse_pgp_pkey,src=./sse_pgp_pkey.key"\
#     --secret="id=codeartifact_token,env=CODEARTIFACT_TOKEN" .

# Build a Private Cloud Unified image (with CODEARTIFACT_TOKEN set as above):
# $ docker build -t flagsmith-private-cloud:dev --target private-cloud-unified \
#     --secret="id=codeartifact_token,env=CODEARTIFACT_TOKEN" .

# Table of Contents
# Stages are described as stage-name [dependencies]

# - Intermediary stages
# * build-node [node]
# * build-node-django [build-node]
# * build-node-selfhosted [build-node]
# * build-python [wolfi-base]
# * build-python-private [build-python]
# * fips-provider [wolfi-base]
# * api-runtime [wolfi-base]
# * api-runtime-private [api-runtime]

# - Internal stages
# * api-test [build-python]
# * api-private-test [build-python-private]

# - Target (shippable) stages
# * private-cloud-api [api-runtime-private, build-python-private]
# * private-cloud-unified [api-runtime-private, build-python-private, build-node-django]
# * saas-api [api-runtime-private, build-python-private]
# * oss-api [api-runtime, build-python]
# * oss-frontend [node:slim, build-node-selfhosted]
# * oss-unified [api-runtime, build-python, build-node-django]

ARG CI_COMMIT_SHA=dev

# Pin runtimes versions
ARG NODE_VERSION=24
ARG PYTHON_VERSION=3.13

# CMVP-validated OpenSSL FIPS provider (certificate #5586, active to 2031-11-12).
# OpenSSL supports loading a validated provider against libcrypto from any
# release 3.0 onwards, so this pairs with the newer OpenSSL in wolfi-base.
# The checksum pin is load-bearing: the validation covers this source only.
# libpq must link the same OpenSSL major as Python, or the two libcryptos
# collide in-process and libpq cannot seed its RNG. 18 is the first to use 4.x.
ARG POSTGRES_VERSION=18
ARG OPENSSL_FIPS_VERSION=3.5.9
ARG OPENSSL_FIPS_SHA256=603f5602e2eef00d77fbd429d34dcd5822bb301757a1bc9cdb24c670f1eb859a

FROM public.ecr.aws/docker/library/node:${NODE_VERSION}-bookworm AS node
FROM cgr.dev/chainguard/wolfi-base:latest AS wolfi-base

# - Intermediary stages
# * build-node
FROM node AS build-node

# Copy the files required to install npm packages
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./frontend/.nvmrc ./frontend/
COPY frontend/bin/ ./frontend/bin/
COPY frontend/env/ ./frontend/env/

ARG ENV=selfhosted
RUN cd frontend && ENV=${ENV} npm ci --quiet --production

COPY frontend /build/frontend

# * build-node-django [build-node]
FROM build-node AS build-node-django

RUN mkdir /build/api && cd frontend && npm run bundledjango

# * build-node-selfhosted [build-node]
FROM build-node AS build-node-selfhosted

RUN cd frontend && npm run bundle

# * build-python
FROM wolfi-base AS build-python
COPY --from=ghcr.io/astral-sh/uv /uv /uvx /bin/
WORKDIR /build

ARG PYTHON_VERSION
ARG POSTGRES_VERSION
RUN apk add build-base linux-headers curl git \
  openssl-dev rust postgresql-${POSTGRES_VERSION}-dev \
  python-${PYTHON_VERSION} \
  python-${PYTHON_VERSION}-dev \
  py${PYTHON_VERSION}-pip

COPY api/pyproject.toml api/uv.lock api/Makefile ./
ENV UV_PROJECT_ENVIRONMENT=/build/.venv \
  UV_PYTHON_PREFERENCE=only-system \
  UV_PYTHON=python${PYTHON_VERSION} \
  UV_LINK_MODE=copy \
  UV_NO_SYNC=1 \
  UV_CACHE_DIR=/root/.cache/uv \
  UV_NO_BINARY_PACKAGE='cryptography psycopg2-binary'
RUN --mount=type=cache,target=/root/.cache/uv \
  make install opts='--no-install-project'

# * build-python-private [build-python]
FROM build-python AS build-python-private

# Install private Python dependencies from CodeArtifact
ARG EXTRAS="--extra private"
RUN --mount=type=secret,id=codeartifact_token \
  --mount=type=cache,target=/root/.cache/uv \
  UV_INDEX_FLAGSMITH_PYPI_PRODUCTION_USERNAME=aws \
  UV_INDEX_FLAGSMITH_PYPI_PRODUCTION_PASSWORD="$(cat /run/secrets/codeartifact_token)" \
  make install-packages opts="--no-install-project ${EXTRAS}"

# * fips-provider
FROM wolfi-base AS fips-provider

ARG OPENSSL_FIPS_VERSION
ARG OPENSSL_FIPS_SHA256
RUN apk add build-base linux-headers perl curl

WORKDIR /src
RUN curl -fsSLO https://github.com/openssl/openssl/releases/download/openssl-${OPENSSL_FIPS_VERSION}/openssl-${OPENSSL_FIPS_VERSION}.tar.gz && \
  echo "${OPENSSL_FIPS_SHA256}  openssl-${OPENSSL_FIPS_VERSION}.tar.gz" | sha256sum -c - && \
  tar xzf openssl-${OPENSSL_FIPS_VERSION}.tar.gz

WORKDIR /src/openssl-${OPENSSL_FIPS_VERSION}
RUN ./Configure enable-fips --prefix=/usr --libdir=lib --openssldir=/etc/ssl && \
  make -j"$(nproc)" && \
  make install_fips

# * api-runtime
FROM wolfi-base AS api-runtime

# Install Python and make it available to venv entrypoints
ARG PYTHON_VERSION
ARG POSTGRES_VERSION
RUN apk add python-${PYTHON_VERSION} libpq-${POSTGRES_VERSION} && \
  mkdir /build/ && ln -s /usr/local/ /build/.venv

# FIPS mode is opt-in: set OPENSSL_CONF=/etc/ssl/openssl-fips.cnf to activate.
COPY --from=fips-provider /usr/lib/ossl-modules/fips.so /usr/lib/ossl-modules/
COPY --from=fips-provider /etc/ssl/fipsmodule.cnf /etc/ssl/fipsmodule.cnf
COPY docker/common/openssl-fips.cnf /etc/ssl/openssl-fips.cnf

WORKDIR /app

COPY api /app/
COPY .release-please-manifest.json /app/.versions.json

ARG PROMETHEUS_MULTIPROC_DIR="/tmp/prometheus"
ARG ACCESS_LOG_LOCATION="/dev/null"
ENV ACCESS_LOG_LOCATION=${ACCESS_LOG_LOCATION} \
  PROMETHEUS_MULTIPROC_DIR=${PROMETHEUS_MULTIPROC_DIR} \
  DJANGO_SETTINGS_MODULE=app.settings.production \
  GUNICORN_WORKERS=3 \
  GUNICORN_THREADS=2 \
  APPLICATION_LOGGERS="api_keys,api_usage,app,app_analytics,audit,auth,billing,cli,code_references,cohorts,common,core,custom_auth,dynamodb,edge_api,edge_control_plane,edge_identities,environments,experimentation,feature_health,feature_lifecycle,features,flagsmith_ldap,gitlab,hubspot,identities,import_export,integrations,invites,launch_darkly,mcp,metrics,oauth2_metadata,onboarding,organisations,platform_hub,projects,rbac,release_pipelines,release_pipelines_logic,saml,scim,segment_membership,segments,sentry_change_tracking,setup,sse,task_processor,telemetry,trust_relationships,usage_reporting,users,warehouse,webhooks,workflows,workflows_logic"

ARG CI_COMMIT_SHA
RUN echo ${CI_COMMIT_SHA} > /app/CI_COMMIT_SHA && \
  mkdir -p ${PROMETHEUS_MULTIPROC_DIR} && \
  chmod 01777 ${PROMETHEUS_MULTIPROC_DIR}

EXPOSE 8000

ENTRYPOINT ["flagsmith"]

CMD ["migrate-and-serve"]

HEALTHCHECK --interval=2s --timeout=2s --retries=3 --start-period=20s \
  CMD flagsmith healthcheck tcp

# * api-runtime-private [api-runtime]
FROM api-runtime AS api-runtime-private

# Install SAML binary dependency
RUN apk add xmlsec

# - Internal stages
# * api-test [build-python]
FROM build-python AS api-test

COPY api /build/

# Tests exercise FIPS mode via OPENSSL_CONF; see .github/actions/verify-fips.
COPY --from=fips-provider /usr/lib/ossl-modules/fips.so /usr/lib/ossl-modules/
COPY --from=fips-provider /etc/ssl/fipsmodule.cnf /etc/ssl/fipsmodule.cnf
COPY docker/common/openssl-fips.cnf /etc/ssl/openssl-fips.cnf

RUN --mount=type=cache,target=/root/.cache/uv \
  make install-packages opts='--extra dev'

CMD ["make", "test"]

# * api-private-test [build-python-private]
FROM build-python-private AS api-private-test

COPY api /build/

# Tests exercise FIPS mode via OPENSSL_CONF; see .github/actions/verify-fips.
COPY --from=fips-provider /usr/lib/ossl-modules/fips.so /usr/lib/ossl-modules/
COPY --from=fips-provider /etc/ssl/fipsmodule.cnf /etc/ssl/fipsmodule.cnf
COPY docker/common/openssl-fips.cnf /etc/ssl/openssl-fips.cnf

RUN --mount=type=secret,id=codeartifact_token \
  --mount=type=cache,target=/root/.cache/uv \
  UV_INDEX_FLAGSMITH_PYPI_PRODUCTION_USERNAME=aws \
  UV_INDEX_FLAGSMITH_PYPI_PRODUCTION_PASSWORD="$(cat /run/secrets/codeartifact_token)" \
  make install-packages opts='--extra dev --extra private --extra private-tests'

CMD ["sh", "-c", "make test && make test-private"]

# - Target (shippable) stages
# * private-cloud-api [api-runtime-private, build-python-private]
FROM api-runtime-private AS private-cloud-api

COPY --from=build-python-private /build/.venv/ /usr/local/

RUN python manage.py collectstatic --no-input
RUN touch ./ENTERPRISE_VERSION

USER nobody

# * private-cloud-unified [api-runtime-private, build-python-private, build-node-django]
FROM api-runtime-private AS private-cloud-unified

COPY --from=build-python-private /build/.venv/ /usr/local/
COPY --from=build-node-django /build/api/ /app/

RUN python manage.py collectstatic --no-input
RUN touch ./ENTERPRISE_VERSION

USER nobody

# * saas-api [api-runtime-private, build-python-private]
FROM api-runtime-private AS saas-api

# Install GnuPG and import private key
RUN --mount=type=secret,id=sse_pgp_pkey \
  apk add gpg gpg-agent && \
  gpg --import /run/secrets/sse_pgp_pkey && \
  mv /root/.gnupg/ /app/ && \
  chown -R nobody /app/.gnupg/

COPY --from=build-python-private /build/.venv/ /usr/local/

RUN python manage.py collectstatic --no-input
RUN touch ./SAAS_DEPLOYMENT

USER nobody

# * oss-api [api-runtime, build-python]
FROM api-runtime AS oss-api

COPY --from=build-python /build/.venv/ /usr/local/

RUN python manage.py collectstatic --no-input

USER nobody

# * oss-frontend [build-node-selfhosted]
FROM wolfi-base AS oss-frontend

ARG NODE_VERSION
RUN apk add nodejs-${NODE_VERSION}

# FIPS mode is opt-in: set OPENSSL_CONF=/etc/ssl/openssl-fips.cnf to activate.
COPY --from=fips-provider /usr/lib/ossl-modules/fips.so /usr/lib/ossl-modules/
COPY --from=fips-provider /etc/ssl/fipsmodule.cnf /etc/ssl/fipsmodule.cnf
COPY docker/common/openssl-fips.cnf /etc/ssl/openssl-fips.cnf

WORKDIR /srv/bt

COPY --from=build-node-selfhosted /build/frontend/ /srv/bt/

ENV NODE_ENV=production

ARG CI_COMMIT_SHA
RUN echo ${CI_COMMIT_SHA} > /srv/bt/CI_COMMIT_SHA
COPY .release-please-manifest.json /srv/bt/.versions.json

EXPOSE 8080

CMD ["node",  "./api/index.js"]

USER nobody

# * oss-unified [api-runtime, build-python, build-node-django]
FROM api-runtime AS oss-unified

COPY --from=build-python /build/.venv/ /usr/local/
COPY --from=build-node-django /build/api/ /app/

RUN python manage.py collectstatic --no-input

USER nobody
