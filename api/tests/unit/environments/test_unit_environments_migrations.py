from django.utils import timezone
from django_test_migrations.migrator import Migrator


def test_use_mv_v2_evaluation_migration__existing_environment__sets_default_values(
    migrator: Migrator,
) -> None:
    # Given
    old_state = migrator.apply_initial_migration(
        ("environments", "0027_auto_20230106_0626")
    )

    Organisation = old_state.apps.get_model("organisations", "Organisation")
    Project = old_state.apps.get_model("projects", "Project")
    Environment = old_state.apps.get_model("environments", "Environment")

    # setup some test data
    organisation = Organisation.objects.create(name="Test Organisation")
    project = Project.objects.create(name="Test project", organisation=organisation)
    environment_1 = Environment.objects.create(
        name="Test environment 1", project=project
    )

    # When
    new_state = migrator.apply_tested_migration(
        ("environments", "0028_add_use_mv_v2_evaluation")
    )
    NewEnvironment = new_state.apps.get_model("environments", "Environment")

    # Then
    # `use_mv_v2_evaluation` is set to false
    assert NewEnvironment.objects.get(id=environment_1.id).use_mv_v2_evaluation is False

    # and if we create a new environment it should have `use_mv_v2_evaluation` set to True
    new_environment = NewEnvironment.objects.create(
        name="Test environment 3", project_id=project.id
    )
    assert new_environment.use_mv_v2_evaluation is True


def test_identity_integrations_migration__existing_documents__marks_active_integrations(
    migrator: Migrator,
) -> None:
    # Given
    old_state = migrator.apply_initial_migration(
        [
            ("environments", "0040_add_stored_environment_document_table"),
            ("heap", "0003_heapconfiguration_deleted_at"),
        ]
    )
    Organisation = old_state.apps.get_model("organisations", "Organisation")
    Project = old_state.apps.get_model("projects", "Project")
    Environment = old_state.apps.get_model("environments", "Environment")
    StoredDocument = old_state.apps.get_model(
        "environments", "StoredEnvironmentDocument"
    )
    HeapConfiguration = old_state.apps.get_model("heap", "HeapConfiguration")

    organisation = Organisation.objects.create(name="Test organisation")
    project = Project.objects.create(name="Test project", organisation=organisation)
    for api_key in ("active", "removed", "unconfigured"):
        environment = Environment.objects.create(
            name=api_key, api_key=api_key, project=project
        )
        StoredDocument.objects.create(api_key=api_key, document={"name": api_key})
        if api_key != "unconfigured":
            HeapConfiguration.objects.create(
                environment=environment,
                api_key="heap-key",
                deleted_at=timezone.now() if api_key == "removed" else None,
            )

    # When
    new_state = migrator.apply_tested_migration(
        ("environments", "0042_backfill_has_identity_integrations")
    )

    # Then
    StoredDocument = new_state.apps.get_model(
        "environments", "StoredEnvironmentDocument"
    )
    assert dict(
        StoredDocument.objects.values_list("api_key", "has_identity_integrations")
    ) == {"active": True, "removed": False, "unconfigured": False}
