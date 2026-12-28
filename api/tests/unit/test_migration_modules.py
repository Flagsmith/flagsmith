import importlib.util
import logging
import sys

from django.db.migrations.loader import MigrationLoader


def test_migration_modules__executed__leave_root_logger_level_unchanged() -> None:
    """Loading migrations must not change how the whole process logs.

    The readiness health check imports every migration module, so a module
    that sets the root logger's level changes which events every API worker
    logs, regardless of `APPLICATION_LOGGERS`.
    """
    # Given
    module_names = {
        type(migration).__module__
        for migration in MigrationLoader(None).disk_migrations.values()
    }
    root_logger = logging.getLogger()
    # As in production. pytest restores its own level after the test.
    root_logger.setLevel(logging.WARNING)
    changed = []

    # When
    for module_name in sorted(module_names):
        # Execute a fresh copy, since the test run may have imported it already.
        spec = importlib.util.spec_from_file_location(
            f"{module_name}__fresh",
            sys.modules[module_name].__file__,
        )
        assert spec and spec.loader
        spec.loader.exec_module(importlib.util.module_from_spec(spec))
        if root_logger.level != logging.WARNING:
            changed.append(module_name)
            root_logger.setLevel(logging.WARNING)

    # Then
    assert changed == []
