from dataclasses import dataclass


@dataclass(frozen=True)
class OrganisationBackfillPacing:
    batch_size: int
    pause_seconds: float
    max_run_seconds: float
