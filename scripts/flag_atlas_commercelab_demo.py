#!/usr/bin/env python3
"""Seed CommerceLab-style flags and prerequisites for local dependency explorer demos.

Requires a running Flagsmith API, admin session cookie or token, and an existing
project. This script uses the public dependencies API only — no database writes.
"""

from __future__ import annotations

import argparse
import os
import sys

import requests

FLAGS = [
    "payment_v2",
    "new_checkout",
    "express_checkout",
    "fraud_detection",
    "premium_support",
    "loyalty_rewards",
    "discount_engine",
    "legacy_checkout",
    "recommendations_v2",
]

# Flagsmith allows one prerequisite level per flag: prerequisites cannot depend on
# other flags. Use star patterns, not multi-hop chains.
CHAINS = [
    ("express_checkout", "new_checkout"),
    ("legacy_checkout", "payment_v2"),
    ("discount_engine", "payment_v2"),
]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default=os.getenv("FLAGSMITH_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--environment-key", required=True)
    parser.add_argument("--project-id", type=int, required=True)
    parser.add_argument("--token", default=os.getenv("FLAGSMITH_API_TOKEN"))
    args = parser.parse_args()

    if not args.token:
        print("Set --token or FLAGSMITH_API_TOKEN to an organisation admin API key.", file=sys.stderr)
        return 1

    session = requests.Session()
    session.headers["Authorization"] = f"Token {args.token}"
    base = args.base_url.rstrip("/")

    def feature_id(name: str) -> int:
        response = session.get(
            f"{base}/api/v1/projects/{args.project_id}/features/",
            params={"search": name},
        )
        response.raise_for_status()
        for row in response.json()["results"]:
            if row["name"] == name:
                return row["id"]
        created = session.post(
            f"{base}/api/v1/projects/{args.project_id}/features/",
            json={"name": name, "project": args.project_id},
        )
        created.raise_for_status()
        return created.json()["id"]

    name_to_id = {name: feature_id(name) for name in FLAGS}

    for dependent, prerequisite in CHAINS:
        dependent_id = name_to_id[dependent]
        prerequisite_id = name_to_id[prerequisite]
        url = (
            f"{base}/api/v1/environments/{args.environment_key}/features/"
            f"{dependent_id}/dependencies/{prerequisite_id}/"
        )
        response = session.post(url)
        if response.status_code == 201:
            print(f"linked {dependent} -> {prerequisite}")
        elif response.status_code == 400:
            print(f"skipped {dependent} -> {prerequisite}: {response.json().get('code')}")
        else:
            response.raise_for_status()

    print("Done. Open Features → Dependency explorer or a flag Dependencies tab.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())