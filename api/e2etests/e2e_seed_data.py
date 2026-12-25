from common.core.utils import is_saas
from common.environments.permissions import (
    UPDATE_FEATURE_STATE,
    VIEW_ENVIRONMENT,
    VIEW_IDENTITIES,
)
from common.projects.permissions import (
    CREATE_ENVIRONMENT,
    CREATE_FEATURE,
    VIEW_AUDIT_LOG,
    VIEW_PROJECT,
)
from django.conf import settings
from django.db import transaction

from edge_api.identities.models import EdgeIdentity
from environments.identities.models import Identity
from environments.models import Environment
from environments.permissions.models import UserEnvironmentPermission
from experimentation.models import (
    WarehouseConnection,
    WarehouseConnectionStatus,
    WarehouseType,
)
from features.feature_types import MULTIVARIATE
from features.models import Feature
from features.multivariate.models import MultivariateFeatureOption
from features.value_types import STRING
from organisations.models import (
    Organisation,
    OrganisationRole,
    OrganisationSubscriptionInformationCache,
    Subscription,
)
from organisations.permissions.models import UserOrganisationPermission
from organisations.permissions.permissions import (
    CREATE_PROJECT,
    MANAGE_USER_GROUPS,
)
from organisations.subscriptions.constants import ENTERPRISE
from projects.models import Project, UserProjectPermission
from users.models import FFAdminUser, UserPermissionGroup
from util.engine_models.identities.models import IdentityModel as EngineIdentity

# Password used by all the test users
PASSWORD = "Str0ngp4ssw0rd!"

PROJECT_PERMISSION_PROJECT = "My Test Project 5 Project Permission"
ENV_PERMISSION_PROJECT = "My Test Project 6 Env Permission"
EXPERIMENTS_PROJECT = "My Test Project 8 Experiments"


def delete_user_and_its_organisations(user_email: str) -> None:
    user: FFAdminUser | None = FFAdminUser.objects.filter(email=user_email).first()

    if user:
        with transaction.atomic():
            user.organisations.all().delete()
            user.delete()


def teardown() -> None:
    # delete users and their orgs created for e2e test by front end
    delete_user_and_its_organisations(user_email=settings.E2E_SIGNUP_USER)
    delete_user_and_its_organisations(user_email=settings.E2E_USER)
    delete_user_and_its_organisations(user_email=settings.E2E_CHANGE_EMAIL_USER)
    delete_user_and_its_organisations(
        user_email=settings.E2E_NON_ADMIN_USER_WITH_ORG_PERMISSIONS
    )
    delete_user_and_its_organisations(
        user_email=settings.E2E_NON_ADMIN_USER_WITH_PROJECT_PERMISSIONS
    )
    delete_user_and_its_organisations(
        user_email=settings.E2E_NON_ADMIN_USER_WITH_ENV_PERMISSIONS
    )
    delete_user_and_its_organisations(
        user_email=settings.E2E_NON_ADMIN_USER_WITH_A_ROLE
    )
    delete_user_and_its_organisations(user_email=settings.E2E_SEPARATE_TEST_USER)
    delete_user_and_its_organisations(user_email=settings.E2E_BILLING_USER)
    delete_user_and_its_organisations(user_email=settings.E2E_TWO_FACTOR_USER)
    delete_user_and_its_organisations(user_email=settings.E2E_ONBOARDING_RELOAD_USER)


def seed_managed_warehouse_connection(environment: Environment) -> None:
    # Self-hosted E2E tests connect the one-click Flagsmith database instead.
    if not is_saas():
        return
    WarehouseConnection.objects.update_or_create(
        environment=environment,
        defaults={
            "warehouse_type": WarehouseType.FLAGSMITH,
            "name": "Flagsmith",
            "status": WarehouseConnectionStatus.CONNECTED,
        },
    )


def seed_data() -> None:
    # create user and organisation for e2e test by front end
    organisation: Organisation = Organisation.objects.create(name="Bullet Train Ltd")
    org_admin: FFAdminUser = FFAdminUser.objects.create_user(  # type: ignore[no-untyped-call]
        email=settings.E2E_USER,
        password=PASSWORD,
        username=settings.E2E_USER,
    )
    org_admin.add_organisation(organisation, OrganisationRole.ADMIN)
    non_admin_user_with_org_permissions: FFAdminUser = FFAdminUser.objects.create_user(  # type: ignore[no-untyped-call]  # noqa: E501
        email=settings.E2E_NON_ADMIN_USER_WITH_ORG_PERMISSIONS,
        password=PASSWORD,
    )
    non_admin_user_with_project_permissions: FFAdminUser = (
        FFAdminUser.objects.create_user(  # type: ignore[no-untyped-call]
            email=settings.E2E_NON_ADMIN_USER_WITH_PROJECT_PERMISSIONS,
            password=PASSWORD,
        )
    )
    non_admin_user_with_env_permissions: FFAdminUser = FFAdminUser.objects.create_user(  # type: ignore[no-untyped-call]  # noqa: E501
        email=settings.E2E_NON_ADMIN_USER_WITH_ENV_PERMISSIONS,
        password=PASSWORD,
    )
    non_admin_user_with_a_role: FFAdminUser = FFAdminUser.objects.create_user(  # type: ignore[no-untyped-call]
        email=settings.E2E_NON_ADMIN_USER_WITH_A_ROLE,
        password=PASSWORD,
    )
    non_admin_user_with_org_permissions.add_organisation(organisation)
    non_admin_user_with_project_permissions.add_organisation(organisation)
    non_admin_user_with_env_permissions.add_organisation(organisation)
    non_admin_user_with_a_role.add_organisation(organisation)

    # Add permissions to the non-admin user with org permissions
    user_org_permission = UserOrganisationPermission.objects.create(
        user=non_admin_user_with_org_permissions, organisation=organisation
    )
    user_org_permission.add_permission(CREATE_PROJECT)
    user_org_permission.add_permission(MANAGE_USER_GROUPS)
    UserPermissionGroup.objects.create(name="TestGroup", organisation=organisation)

    separate_org: Organisation = Organisation.objects.create(name="E2E Separate Org")
    separate_test_user: FFAdminUser = FFAdminUser.objects.create_user(  # type: ignore[no-untyped-call]
        email=settings.E2E_SEPARATE_TEST_USER,
        password=PASSWORD,
    )
    separate_test_user.add_organisation(separate_org, OrganisationRole.ADMIN)

    # Billing-tab tests need an organisation on a Free plan (no
    # `subscription_id`) so PaymentButton renders the Chargebee DOM-scan
    # branch. The default Subscription created by Organisation's AFTER_CREATE
    # hook already matches — leave it untouched.
    billing_org: Organisation = Organisation.objects.create(name="E2E Billing Org")
    billing_user: FFAdminUser = FFAdminUser.objects.create_user(  # type: ignore[no-untyped-call]
        email=settings.E2E_BILLING_USER,
        password=PASSWORD,
    )
    billing_user.add_organisation(billing_org, OrganisationRole.ADMIN)

    # Two-factor setup is only offered on paid plans.
    two_factor_org: Organisation = Organisation.objects.create(
        name="E2E Two Factor Org"
    )
    two_factor_user: FFAdminUser = FFAdminUser.objects.create_user(  # type: ignore[no-untyped-call]
        email=settings.E2E_TWO_FACTOR_USER,
        password=PASSWORD,
    )
    two_factor_user.add_organisation(two_factor_org, OrganisationRole.ADMIN)
    Subscription.objects.filter(organisation=two_factor_org).update(
        plan=ENTERPRISE, subscription_id="test_two_factor_subscription_id"
    )

    # We add different projects and environments to give each e2e test its own isolated context.
    project_test_data = [
        {
            "name": "My Test Project",
            "environments": [
                "Development",
                "Production",
            ],
        },
        {"name": "My Test Project 2", "environments": ["Development"]},
        {"name": "My Test Project 3", "environments": ["Development"]},
        {"name": "My Test Project 4", "environments": ["Development"]},
        {
            "name": PROJECT_PERMISSION_PROJECT,
            "environments": ["Development"],
        },
        {"name": ENV_PERMISSION_PROJECT, "environments": ["Development"]},
        {"name": "My Test Project 7 Role", "environments": ["Development"]},
        {"name": EXPERIMENTS_PROJECT, "environments": ["Development"]},
    ]
    # Upgrade organisation seats
    Subscription.objects.filter(organisation__in=org_admin.organisations.all()).update(
        max_seats=8, plan=ENTERPRISE, subscription_id="test_subscription_id"
    )
    # On SaaS, plan limits such as audit log visibility come from the
    # subscription information cache, which starts with free plan limits.
    for subscription_cache in OrganisationSubscriptionInformationCache.objects.filter(
        organisation__in=org_admin.organisations.all()
    ).select_related("organisation__subscription"):
        subscription = subscription_cache.organisation.subscription
        subscription_cache.upgrade_to_enterprise(
            seats=subscription.max_seats,
            api_calls=subscription.max_api_calls,
        )
        subscription_cache.save()

    # Create projects and environments
    projects = []
    environments = []
    for project_info in project_test_data:
        project = Project.objects.create(
            name=project_info["name"], organisation=organisation
        )
        if project_info["name"] == PROJECT_PERMISSION_PROJECT:
            # Add permissions to the non-admin user with project permissions
            user_proj_permission: UserProjectPermission = (
                UserProjectPermission.objects.create(
                    user=non_admin_user_with_project_permissions, project=project
                )
            )
            [
                user_proj_permission.add_permission(permission_key)
                for permission_key in [
                    VIEW_PROJECT,
                    CREATE_ENVIRONMENT,
                    CREATE_FEATURE,
                    VIEW_AUDIT_LOG,
                ]
            ]
        projects.append(project)

        for env_name in project_info["environments"]:
            environment = Environment.objects.create(name=env_name, project=project)

            if project_info["name"] == ENV_PERMISSION_PROJECT:
                # Add permissions to the non-admin user with env permissions
                user_env_permission = UserEnvironmentPermission.objects.create(
                    user=non_admin_user_with_env_permissions, environment=environment
                )
                user_env_proj_permission: UserProjectPermission = (
                    UserProjectPermission.objects.create(
                        user=non_admin_user_with_env_permissions, project=project
                    )
                )
                user_env_proj_permission.add_permission(VIEW_PROJECT)
                user_env_proj_permission.add_permission(CREATE_FEATURE)
                [
                    user_env_permission.add_permission(permission_key)
                    for permission_key in [
                        VIEW_ENVIRONMENT,
                        UPDATE_FEATURE_STATE,
                        VIEW_IDENTITIES,
                    ]
                ]
            environments.append(environment)

        if project_info["name"] == EXPERIMENTS_PROJECT:
            experiment_feature = Feature.objects.create(
                name="experiment_checkout",
                project=project,
                type=MULTIVARIATE,
                initial_value="control",
            )
            for variant_key, variant_value in (("variant_a", "a"), ("variant_b", "b")):
                MultivariateFeatureOption.objects.create(
                    feature=experiment_feature,
                    key=variant_key,
                    type=STRING,
                    string_value=variant_value,
                    default_percentage_allocation=0,
                )
            seed_managed_warehouse_connection(environment)

    # We're only creating identities for 6 of the 7 environments because
    # they are necessary for the environments created above and to keep
    # the e2e tests isolated."
    identities_test_data = [
        {"identifier": settings.E2E_IDENTITY, "environment": environments[2]},
        {"identifier": settings.E2E_IDENTITY, "environment": environments[3]},
        {"identifier": settings.E2E_IDENTITY, "environment": environments[4]},
        {"identifier": settings.E2E_IDENTITY, "environment": environments[5]},
        {"identifier": settings.E2E_IDENTITY, "environment": environments[6]},
        {"identifier": settings.E2E_IDENTITY, "environment": environments[7]},
    ]

    for identity_info in identities_test_data:
        if settings.IDENTITIES_TABLE_NAME_DYNAMO:
            engine_identity = EngineIdentity(  # pragma: no cover
                identifier=identity_info["identifier"],
                environment_api_key=identity_info["environment"].api_key,
            )
            EdgeIdentity(engine_identity).save()  # pragma: no cover
        else:
            Identity.objects.create(**identity_info)
