from django_test_migrations.migrator import Migrator


def test_0002__reversed_with_trust_relationships_without_audience__restores_audiences(
    migrator: Migrator,
) -> None:
    # Given: a legacy trust relationship, and two created without an audience
    new_state = migrator.apply_initial_migration(
        ("trust_relationships", "0002_make_audience_legacy")
    )
    Organisation = new_state.apps.get_model("organisations", "Organisation")
    MasterAPIKey = new_state.apps.get_model("api_keys", "MasterAPIKey")
    TrustRelationship = new_state.apps.get_model(
        "trust_relationships", "TrustRelationship"
    )
    organisation = Organisation.objects.create(name="Test Org")
    audiences = ["https://github.com/Flagsmith", None, None]
    ids = []
    for index, audience in enumerate(audiences):
        master_api_key = MasterAPIKey.objects.create(
            id=f"prefix{index}.hash",
            prefix=f"prefix{index}",
            hashed_key="hash",
            name=f"Key {index}",
            organisation=organisation,
        )
        ids.append(
            TrustRelationship.objects.create(
                organisation=organisation,
                name=f"CI {index}",
                issuer="https://token.actions.githubusercontent.com",
                audience=audience,
                master_api_key=master_api_key,
            ).id
        )

    # When
    old_state = migrator.apply_tested_migration(("trust_relationships", "0001_initial"))

    # Then
    OldTrustRelationship = old_state.apps.get_model(
        "trust_relationships", "TrustRelationship"
    )
    restored = [OldTrustRelationship.objects.get(id=id_).audience for id_ in ids]
    assert restored[0] == "https://github.com/Flagsmith"
    assert all(audience.startswith("urn:uuid:") for audience in restored[1:])
    assert restored[1] != restored[2]
