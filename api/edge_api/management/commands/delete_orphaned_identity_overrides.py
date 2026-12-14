from argparse import ArgumentParser
from collections import Counter
from typing import Any

from django.core.management import BaseCommand, CommandError

from edge_api.identities.orphaned_overrides import (
    identity_overrides_reconcilable,
    iter_orphaned_identity_overrides,
    reconcile_identity_overrides,
)
from environments.models import Environment


class Command(BaseCommand):
    help = (
        "Delete identity overrides in the environments_v2 table that the identity "
        "they belong to no longer has, so that local evaluation and the dashboard "
        "agree with the identity document."
    )

    def add_arguments(self, parser: ArgumentParser) -> None:
        parser.add_argument(
            "--environment-id",
            dest="environment_id",
            type=int,
            required=True,
            help="ID of the environment to reconcile",
        )
        parser.add_argument(
            "--dry-run",
            dest="dry_run",
            action="store_true",
            help="Report what would be deleted without deleting anything",
        )

    def handle(
        self,
        *args: Any,
        environment_id: int,
        dry_run: bool,
        **options: Any,
    ) -> None:
        try:
            environment = Environment.objects.get(id=environment_id)
        except Environment.DoesNotExist:
            raise CommandError(f"Environment {environment_id} does not exist")

        if not identity_overrides_reconcilable():
            raise CommandError(
                "DynamoDB is not configured, so this installation holds no "
                "identity overrides to reconcile"
            )

        if dry_run:
            reasons: Counter[str] = Counter()
            for orphaned_identity_override in iter_orphaned_identity_overrides(
                environment
            ):
                reasons[orphaned_identity_override.reason.value] += 1
                self.stdout.write(
                    "\t".join(
                        [
                            orphaned_identity_override.reason.value,
                            orphaned_identity_override.feature_name,
                            orphaned_identity_override.identifier,
                            orphaned_identity_override.document_key,
                        ]
                    )
                )
            self.stdout.write(f"orphaned: {sum(reasons.values())} {dict(reasons)}")
            return

        summary = reconcile_identity_overrides(environment)
        self.stdout.write(
            f"orphaned: {summary.orphaned_count} "
            f"deleted: {summary.deleted_count} "
            f"skipped: {summary.skipped_count} "
            f"{summary.reasons}"
        )
