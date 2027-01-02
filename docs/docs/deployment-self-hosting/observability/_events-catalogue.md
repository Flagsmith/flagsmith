
### `api_usage.email.send_failed`

Logged at `exception` from:
 - `api/organisations/task_helpers.py:38`

Attributes:
 - `email.subject`
 - `organisation.id`

### `api_usage.notification.evaluated`

Logged at `info` from:
 - `api/organisations/task_helpers.py:175`

Attributes:
 - `allowed_api_calls`
 - `api_usage`
 - `api_usage_percent`
 - `matched_threshold`
 - `organisation.id`
 - `period_ends_at`
 - `period_starts_at`

### `api_usage.notification.missing_billing_starts_at`

Logged at `error` from:
 - `api/organisations/task_helpers.py:140`

Attributes:
 - `organisation.id`

### `api_usage.notification.sent`

Logged at `info` from:
 - `api/organisations/task_helpers.py:198`

Attributes:
 - `matched_threshold`
 - `organisation.id`

### `api_usage.overage.charge_failed`

Logged at `exception` from:
 - `api/organisations/tasks.py:325`

Attributes:
 - `api_overage`
 - `organisation.id`

### `api_usage.overage.charged`

Logged at `info` from:
 - `api/organisations/tasks.py:332`

Attributes:
 - `api_overage`
 - `organisation.id`
 - `quantity`

### `api_usage.overage.missing_allowance`

Logged at `error` from:
 - `api/organisations/tasks.py:223`

Attributes:
 - `organisation.id`

### `api_usage.overage.missing_subscription_id`

Logged at `error` from:
 - `api/organisations/tasks.py:304`

Attributes:
 - `organisation.id`

### `api_usage.overage.skipped`

Logged at `info` from:
 - `api/organisations/tasks.py:250`
 - `api/organisations/tasks.py:274`

Attributes:
 - `allowed_30d_api_calls`
 - `api_limit`
 - `api_usage`
 - `organisation.id`
 - `reason`

### `api_usage.overage.unknown_plan`

Logged at `error` from:
 - `api/organisations/tasks.py:318`

Attributes:
 - `organisation.id`
 - `subscription.plan`

### `api_usage.restriction.applied`

Logged at `info` from:
 - `api/organisations/tasks.py:460`

Attributes:
 - `allowed_30d_api_calls`
 - `api_usage`
 - `block_access_to_admin`
 - `organisation.id`
 - `stop_serving_flags`

### `api_usage.restriction.failed`

Logged at `exception` from:
 - `api/organisations/tasks.py:394`

Attributes:
 - `organisation.id`

### `api_usage.restriction.skipped`

Logged at `info` from:
 - `api/organisations/tasks.py:441`

Attributes:
 - `allowed_30d_api_calls`
 - `api_usage`
 - `organisation.id`

### `app_analytics.no_analytics_database_configured`

Logged at `warning` from:
 - `api/app_analytics/analytics_db_service.py:91`
 - `api/app_analytics/analytics_db_service.py:238`
 - `api/app_analytics/analytics_db_service.py:329`

Attributes:
 - `details`

### `audit.search.timed_out`

Logged at `warning` from:
 - `api/audit/views.py:63`

Attributes:
 - `organisation.id`
 - `project.id`

### `auth.login.failed`

Logged at `info` from:
 - `api/custom_auth/oauth/views.py:48`
 - `api/custom_auth/oauth/views.py:81`
 - `api/custom_auth/serializers.py:53`
 - `api/custom_auth/serializers.py:69`
 - `api/custom_auth/serializers.py:73`
 - `api/custom_auth/signals.py:63`
 - `api/custom_auth/signals.py:89`
 - `api/custom_auth/views.py:113`

Attributes:
 - `amplitude.user_id`
 - `auth_type`
 - `error.message`
 - `reason`

### `auth.login.succeeded`

Logged at `info` from:
 - `api/custom_auth/signals.py:50`
 - `api/custom_auth/signals.py:76`
 - `api/custom_auth/signals.py:115`

Attributes:
 - `amplitude.user_id`
 - `auth_type`
 - `mfa_used`

### `auth.signup.failed`

Logged at `info` from:
 - `api/custom_auth/oauth/serializers.py:116`
 - `api/custom_auth/views.py:165`

Attributes:
 - `auth_type`
 - `field`
 - `reason`

### `auth.user.activated`

Logged at `info` from:
 - `api/custom_auth/signals.py:35`

Attributes:
 - `amplitude.user_id`
 - `auth_type`
 - `seconds_since_signup`

### `auth.user.signed_up`

Logged at `info` from:
 - `api/custom_auth/signals.py:109`
 - `api/custom_auth/views.py:172`

Attributes:
 - `amplitude.user_id`
 - `auth_type`
 - `email_verification_required`
 - `sign_up_type`

### `billing.checkout.completed`

Logged at `info` from:
 - `api/organisations/serializers.py:273`

Attributes:
 - `amplitude.group_properties.plan`
 - `amplitude.user_id`
 - `organisation.id`
 - `subscription.plan`

### `billing.seat.added`

Logged at `info` from:
 - `api/organisations/chargebee/chargebee.py:239`

Attributes:
 - `addon.id`
 - `organisation.id`
 - `seats.new`
 - `seats.previous`
 - `subscription.id`

### `billing.subscription.churned`

Logged at `info` from:
 - `api/organisations/models.py:387`

Attributes:
 - `amplitude.group_properties.plan`
 - `organisation.id`
 - `subscription.plan`
 - `subscription.previous_plan`
 - `subscription.was_trial`

### `billing.subscription.downgraded`

Logged at `info` from:
 - `api/organisations/models.py:392`

Attributes:
 - `amplitude.group_properties.plan`
 - `organisation.id`
 - `subscription.plan`
 - `subscription.previous_plan`

### `billing.subscription.updated`

Logged at `info` from:
 - `api/organisations/chargebee/webhook_handlers.py:134`

Attributes:
 - `amplitude.group_properties.plan`
 - `amplitude.group_properties.subscription_status`
 - `chargebee.event_type`
 - `organisation.id`
 - `subscription.cancel_reason`
 - `subscription.cancel_reason_code`
 - `subscription.plan`
 - `subscription.previous_plan`
 - `subscription.status`

### `billing.subscription.upgraded`

Logged at `info` from:
 - `api/organisations/models.py:381`

Attributes:
 - `amplitude.group_properties.plan`
 - `enterprise_trial.converted`
 - `enterprise_trial.started`
 - `organisation.id`
 - `subscription.plan`
 - `subscription.previous_plan`

### `cli.request.made`

Logged at `info` from:
 - `api/telemetry/middleware.py:71`
 - `api/telemetry/middleware.py:73`

Attributes:
 - `amplitude.user_id`
 - `cli.arch`
 - `cli.os`
 - `cli.version`
 - `organisation.id`
 - `status`

### `code_references.cleanup_issues.created`

Logged at `info` from:
 - `api/integrations/github/views.py:391`

Attributes:
 - `issues_created.count`
 - `organisation.id`

### `code_references.scan.created`

Logged at `info` from:
 - `api/projects/code_references/views.py:61`

Attributes:
 - `code_references.count`
 - `feature.count`

### `cohorts.cohort.created`

Logged at `info` from:
 - `api/cohorts/services.py:154`

Attributes:
 - `cohort.id`
 - `environment.id`
 - `organisation.id`
 - `project.id`
 - `segment.id`

### `cohorts.cohort.deleted`

Logged at `info` from:
 - `api/cohorts/services.py:491`

Attributes:
 - `cohort.id`
 - `environment.id`

### `cohorts.cohort.deletion_requested`

Logged at `info` from:
 - `api/cohorts/services.py:475`

Attributes:
 - `cohort.id`
 - `environment.id`

### `cohorts.csv.synced`

Logged at `info` from:
 - `api/cohorts/services.py:423`

Attributes:
 - `adds.count`
 - `cohort.id`
 - `cohort.version`
 - `environment.id`
 - `removes.count`
 - `unchanged.count`

### `cohorts.membership.adds_received`

Logged at `info` from:
 - `api/cohorts/services.py:274`

Attributes:
 - `cohort.id`
 - `deltas.count`
 - `environment.id`

### `cohorts.membership.applied`

Logged at `info` from:
 - `api/cohorts/services.py:105`

Attributes:
 - `adds.count`
 - `cohort.id`
 - `environment.id`
 - `removes.count`

### `cohorts.membership.apply.skipped`

Logged at `info` from:
 - `api/cohorts/tasks.py:22`

Attributes:
 - `cohort.id`
 - `reason`

### `cohorts.membership.apply.throttled`

Logged at `warning` from:
 - `api/cohorts/tasks.py:32`

Attributes:
 - `cohort.id`

### `cohorts.membership.removals_received`

Logged at `info` from:
 - `api/cohorts/services.py:299`

Attributes:
 - `cohort.id`
 - `deltas.count`
 - `environment.id`
 - `members.matched`

### `cohorts.sync_webhook.rejected`

Logged at `warning` from:
 - `api/cohorts/sync_views.py:226`

Attributes:
 - `action`
 - `environment.id`
 - `error.code`
 - `error.message`
 - `source`

### `dynamodb.environment_document_compressed`

Logged at `info` from:
 - `api/environments/dynamodb/wrappers/environment_wrapper.py:94`

Attributes:
 - `environment_api_key`
 - `environment_id`

### `environments.document.build_failed`

Logged at `error` from:
 - `api/environments/services.py:33`

Attributes:
 - `environment.id`
 - `exc_info`
 - `organisation.id`
 - `project.id`

### `experimentation.encrypted_field.decrypt_failed`

Logged at `warning` from:
 - `api/experimentation/fields.py:37`

Attributes:
 - `exc_info`

### `experimentation.experiment.completed`

Logged at `info` from:
 - `api/experimentation/services.py:691`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`
 - `organisation.id`
 - `project.id`
 - `rollout.decision`
 - `variant.id`

### `experimentation.experiment.created`

Logged at `info` from:
 - `api/experimentation/views.py:476`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`
 - `metrics.count`
 - `organisation.id`
 - `project.id`

### `experimentation.experiment.first_exposed`

Logged at `info` from:
 - `api/experimentation/tasks.py:83`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`
 - `first_exposed_at`
 - `organisation.id`
 - `project.id`

### `experimentation.experiment.paused`

Logged at `info` from:
 - `api/experimentation/services.py:678`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`
 - `organisation.id`
 - `project.id`

### `experimentation.experiment.resumed`

Logged at `info` from:
 - `api/experimentation/services.py:676`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`
 - `organisation.id`
 - `project.id`

### `experimentation.experiment.started`

Logged at `info` from:
 - `api/experimentation/services.py:674`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`
 - `organisation.id`
 - `project.id`

### `experimentation.exposures.compute_failed`

Logged at `error` from:
 - `api/experimentation/tasks.py:64`

Attributes:
 - `environment.id`
 - `exc_info`
 - `experiment.id`
 - `feature.id`
 - `organisation.id`

### `experimentation.exposures.compute_unsupported`

Logged at `warning` from:
 - `api/experimentation/tasks.py:54`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `organisation.id`
 - `warehouse.type`

### `experimentation.metric.created`

Logged at `info` from:
 - `api/experimentation/views.py:843`

Attributes:
 - `environment.id`
 - `metric.aggregation`
 - `metric.id`
 - `organisation.id`
 - `project.id`

### `experimentation.results.compute_failed`

Logged at `error` from:
 - `api/experimentation/tasks.py:127`

Attributes:
 - `environment.id`
 - `exc_info`
 - `experiment.id`
 - `organisation.id`

### `experimentation.results.compute_unsupported`

Logged at `warning` from:
 - `api/experimentation/tasks.py:117`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `organisation.id`
 - `warehouse.type`

### `experimentation.rollout.applied`

Logged at `info` from:
 - `api/experimentation/services.py:1226`

Attributes:
 - `audience.match`
 - `audience.segment_ids`
 - `audience.segments_count`
 - `author.api_key_id`
 - `author.id`
 - `environment.id`
 - `experiment.id`
 - `feature.id`
 - `rollout.percentage`

### `experimentation.rollout.superseded`

Logged at `info` from:
 - `api/experimentation/services.py:817`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`
 - `superseded_experiment.id`

### `experimentation.sdk_events.rejected`

Logged at `warning` from:
 - `api/experimentation/services.py:227`

Attributes:
 - `environment.id`
 - `rejected_events.count`
 - `rejected_events.fields`
 - `submitted_events.count`

### `experimentation.usage.recorded`

Logged at `info` from:
 - `api/experimentation/services.py:1487`

Attributes:
 - `month`
 - `rows.count`

### `feature_health.feature_health_event_dismissal_not_supported`

Logged at `warning` from:
 - `api/features/feature_health/services.py:136`

Attributes:
 - `feature_health_event_external_id`
 - `feature_health_event_id`
 - `feature_health_event_type`
 - `provider_name`

### `feature_health.feature_health_provider_error`

Logged at `error` from:
 - `api/features/feature_health/services.py:51`

Attributes:
 - `exc_info`
 - `provider_id`
 - `provider_name`

### `feature_health.invalid_feature_health_webhook_path_requested`

Logged at `warning` from:
 - `api/features/feature_health/providers/services.py:30`

Attributes:
 - `path`

### `feature_lifecycle.summarised`

Logged at `info` from:
 - `api/features/feature_lifecycle/views.py:53`

Attributes:
 - `environment.id`
 - `organisation.id`

### `features.dependencies.create_failed`

Logged at `info` from:
 - `api/features/dependencies/services.py:212`
 - `api/features/dependencies/services.py:498`
 - `api/features/dependencies/services.py:503`
 - `api/features/dependencies/services.py:513`
 - `api/features/dependencies/services.py:570`
 - `api/features/dependencies/services.py:573`

Attributes:
 - `environment.key`
 - `feature.name`
 - `organisation.id`
 - `prerequisite_feature.name`
 - `project.id`

### `features.dependencies.created`

Logged at `info` from:
 - `api/features/dependencies/services.py:138`

Attributes:
 - `environment.key`
 - `feature.name`
 - `organisation.id`
 - `prerequisite_feature.name`
 - `project.id`

### `features.dependencies.delete_failed`

Logged at `info` from:
 - `api/features/dependencies/services.py:645`
 - `api/features/dependencies/services.py:659`

Attributes:
 - `environment.key`
 - `feature.name`
 - `organisation.id`
 - `prerequisite_feature.name`
 - `project.id`

### `features.dependencies.deleted`

Logged at `info` from:
 - `api/features/dependencies/services.py:110`
 - `api/features/dependencies/services.py:136`

Attributes:
 - `environment.key`
 - `feature.name`
 - `organisation.id`
 - `prerequisite_feature.name`
 - `project.id`

### `features.flag.staged`

Logged at `info` from:
 - `api/features/future/services.py:463`

Attributes:
 - `change_request.id`
 - `environment.id`
 - `feature.id`
 - `organisation.id`
 - `project.id`
 - `segment_overrides.created.segment.ids`
 - `segment_overrides.deleted.segment.ids`

### `features.flag.update_rejected`

Logged at `warning` from:
 - `api/features/future/views.py:36`

Attributes:
 - `environment.id`
 - `feature.id`
 - `organisation.id`
 - `project.id`
 - `reason`

### `features.flag.updated`

Logged at `info` from:
 - `api/features/future/services.py:559`
 - `api/features/future/services.py:628`

Attributes:
 - `environment.id`
 - `feature.id`
 - `organisation.id`
 - `project.id`
 - `segment_overrides.created.segment.ids`
 - `segment_overrides.deleted.segment.ids`
 - `segment_overrides.updated.segment.ids`

### `features.version.publish_rejected`

Logged at `warning` from:
 - `api/features/versioning/views.py:60`

Attributes:
 - `environment.id`
 - `feature.id`
 - `organisation.id`
 - `project.id`
 - `reason`

### `gitlab.api_call.failed`

Logged at `error` from:
 - `api/integrations/gitlab/views/browse_gitlab.py:59`

Attributes:
 - `exc_info`
 - `organisation.id`
 - `project.id`

### `gitlab.comment.post_failed`

Logged at `warning` from:
 - `api/integrations/gitlab/services/comments.py:69`

Attributes:
 - `exc_info`
 - `feature.id`
 - `gitlab.project.path`
 - `gitlab.resource.iid`
 - `organisation.id`
 - `project.id`

### `gitlab.comment.posted`

Logged at `info` from:
 - `api/integrations/gitlab/services/comments.py:71`

Attributes:
 - `feature.id`
 - `gitlab.project.path`
 - `gitlab.resource.iid`
 - `organisation.id`
 - `project.id`

### `gitlab.configuration.created`

Logged at `info` from:
 - `api/integrations/gitlab/views/configuration.py:26`

Attributes:
 - `gitlab_instance_url`
 - `organisation.id`
 - `project.id`

### `gitlab.configuration.updated`

Logged at `info` from:
 - `api/integrations/gitlab/views/configuration.py:34`

Attributes:
 - `gitlab_instance_url`
 - `organisation.id`
 - `project.id`

### `gitlab.label.created`

Logged at `info` from:
 - `api/integrations/gitlab/services/labels.py:66`

Attributes:
 - `feature.id`
 - `gitlab_project.path`
 - `organisation.id`
 - `project.id`
 - `resource.iid`
 - `resource.type`

### `gitlab.label.failed`

Logged at `exception` from:
 - `api/integrations/gitlab/services/labels.py:76`

Attributes:
 - `feature.id`
 - `gitlab_project.path`
 - `organisation.id`
 - `project.id`
 - `resource.iid`
 - `resource.type`

### `gitlab.label.removal_failed`

Logged at `exception` from:
 - `api/integrations/gitlab/tasks.py:189`

Attributes:
 - `feature.id`
 - `gitlab_project.path`
 - `project.id`
 - `resource.iid`
 - `resource.type`

### `gitlab.label.removed`

Logged at `info` from:
 - `api/integrations/gitlab/tasks.py:187`

Attributes:
 - `feature.id`
 - `gitlab_project.path`
 - `project.id`
 - `resource.iid`
 - `resource.type`

### `gitlab.resource.linked`

Logged at `info` from:
 - `api/integrations/vcs/services.py:38`

Attributes:
 - `feature.id`
 - `organisation.id`
 - `project.id`
 - `resource.type`

### `gitlab.resource.unlinked`

Logged at `info` from:
 - `api/integrations/vcs/services.py:73`

Attributes:
 - `feature.id`
 - `organisation.id`
 - `project.id`
 - `resource.type`

### `gitlab.webhook.deregistered`

Logged at `info` from:
 - `api/integrations/gitlab/services/webhooks.py:157`

Attributes:
 - `gitlab.hook.id`
 - `gitlab.project.id`
 - `organisation.id`
 - `project.id`

### `gitlab.webhook.deregistration_failed`

Logged at `warning` from:
 - `api/integrations/gitlab/services/webhooks.py:150`

Attributes:
 - `exc_info`
 - `gitlab.hook.id`
 - `gitlab.project.id`
 - `organisation.id`
 - `project.id`

### `gitlab.webhook.processed`

Logged at `info` from:
 - `api/integrations/gitlab/views/webhook.py:35`

Attributes:
 - `action`
 - `object_kind`
 - `organisation.id`
 - `project.id`

### `gitlab.webhook.registered`

Logged at `info` from:
 - `api/integrations/gitlab/services/webhooks.py:110`

Attributes:
 - `gitlab.hook.id`
 - `gitlab.project.id`
 - `gitlab.project.path`
 - `organisation.id`
 - `project.id`

### `gitlab.webhook.registration_failed`

Logged at `error` from:
 - `api/integrations/gitlab/services/webhooks.py:95`

Attributes:
 - `exc_info`
 - `gitlab.project.path`
 - `organisation.id`
 - `project.id`

### `invites.invite.accept_failed`

Logged at `info` from:
 - `api/organisations/invites/views.py:64`
 - `api/organisations/invites/views.py:68`
 - `api/organisations/invites/views.py:94`
 - `api/organisations/invites/views.py:100`

Attributes:
 - `amplitude.user_id`
 - `invite.id`
 - `invite.type`
 - `organisation.id`
 - `reason`

### `invites.invite.accepted`

Logged at `info` from:
 - `api/organisations/invites/views.py:71`
 - `api/organisations/invites/views.py:103`

Attributes:
 - `amplitude.user_id`
 - `invite.id`
 - `invite.role`
 - `invite.type`
 - `organisation.id`

### `invites.invite.created`

Logged at `info` from:
 - `api/organisations/invites/models.py:43`

Attributes:
 - `invite.id`
 - `invite.role`
 - `invite.type`
 - `organisation.id`

### `launch_darkly.import_failed`

Logged at `exception` from:
 - `api/integrations/launch_darkly/tasks.py:36`

Attributes:
 - `import_request_id`
 - `ld_project_key`
 - `organisation_id`
 - `project_id`

### `launch_darkly.import_rate_limit_reached`

Logged at `warning` from:
 - `api/integrations/launch_darkly/tasks.py:26`

Attributes:
 - `error_message`
 - `import_request_id`
 - `ld_project_key`
 - `organisation_id`
 - `project_id`
 - `retry_at`

### `mcp.tool.called`

Logged at `info` from:
 - `api/telemetry/middleware.py:47`
 - `api/telemetry/middleware.py:49`

Attributes:
 - `organisation.id`
 - `status`

### `oauth2_metadata.registration.rejected`

Logged at `error` from:
 - `api/oauth2_metadata/views.py:175`

Attributes:
 - `client.name`
 - `error`
 - `error_description`
 - `redirect_uris`
 - `user_agent`

### `onboarding.environment.already_evaluated`

Logged at `info` from:
 - `api/environments/onboarding/services.py:36`

Attributes:
 - `environment.id`
 - `organisation.id`
 - `project.id`
 - `sdk.label`

### `onboarding.environment.first_evaluated`

Logged at `info` from:
 - `api/environments/onboarding/services.py:72`

Attributes:
 - `environment.age_days`
 - `environment.id`
 - `is_first_in_organisation`
 - `organisation.id`
 - `project.id`
 - `sdk.label`

### `organisations.billing_term.stale`

Logged at `warning` from:
 - `api/organisations/models.py:668`

Attributes:
 - `billing_term.ends_at`
 - `billing_term.starts_at`
 - `organisation.id`

### `organisations.organisation.created`

Logged at `info` from:
 - `api/organisations/views.py:136`

Attributes:
 - `amplitude.group_properties.plan`
 - `amplitude.user_id`
 - `organisation.id`
 - `user.organisations.count`

### `platform_hub.no_analytics_database_configured`

Logged at `warning` from:
 - `api/platform_hub/services.py:116`
 - `api/platform_hub/services.py:206`
 - `api/platform_hub/services.py:428`

Attributes:

### `segment_membership.compute.segment.skipped`

Logged at `error` from:
 - `api/segment_membership/services.py:149`

Attributes:
 - `project.id`
 - `reason`
 - `segment.id`

### `segment_membership.members.segment.skipped`

Logged at `error` from:
 - `api/segment_membership/services.py:215`

Attributes:
 - `reason`
 - `segment.id`

### `segment_membership.refresh.project.completed`

Logged at `info` from:
 - `api/segment_membership/tasks.py:272`

Attributes:
 - `membership_counts.count`
 - `project.id`
 - `stale_counts.count`

### `segment_membership.refresh.project.failed`

Logged at `exception` from:
 - `api/segment_membership/tasks.py:245`

Attributes:
 - `project.id`

### `segment_membership.refresh.project.skipped`

Logged at `info` from:
 - `api/segment_membership/tasks.py:212`
 - `api/segment_membership/tasks.py:224`

Attributes:
 - `project.id`
 - `reason`
 - `stale_counts.count`

### `segment_membership.seed.environment.completed`

Logged at `info` from:
 - `api/segment_membership/tasks.py:127`

Attributes:
 - `environment.id`
 - `organisation.id`
 - `project.id`
 - `rows.count`

### `segment_membership.seed.environment.failed`

Logged at `exception` from:
 - `api/segment_membership/tasks.py:120`

Attributes:
 - `environment.id`
 - `organisation.id`
 - `project.id`

### `segment_membership.seed.skipped`

Logged at `warning` from:
 - `api/segment_membership/tasks.py:70`
 - `api/segment_membership/tasks.py:75`
 - `api/segment_membership/tasks.py:80`

Attributes:
 - `organisation.id`
 - `reason`

### `segments.delete_rejected`

Logged at `warning` from:
 - `api/segments/views.py:299`

Attributes:
 - `organisation.id`
 - `project.id`
 - `reason`
 - `segment.id`

### `segments.serializers.segment_revision_created`

Logged at `info` from:
 - `api/segments/serializers.py:244`

Attributes:
 - `revision_id`
 - `segment_id`

### `segments.update_rejected`

Logged at `warning` from:
 - `api/segments/views.py:271`

Attributes:
 - `organisation.id`
 - `project.id`
 - `reason`
 - `segment.id`

### `sentry_change_tracking.integration_error`

Logged at `warning` from:
 - `api/integrations/sentry/change_tracking.py:109`

Attributes:
 - `feature_name`
 - `sentry_action`
 - `sentry_response_body`
 - `sentry_response_status`

### `sentry_change_tracking.request_failure`

Logged at `warning` from:
 - `api/integrations/sentry/change_tracking.py:99`

Attributes:
 - `error`
 - `feature_name`
 - `sentry_action`

### `sentry_change_tracking.sending`

Logged at `debug` from:
 - `api/integrations/sentry/change_tracking.py:84`

Attributes:
 - `feature_name`
 - `headers`
 - `payload`
 - `sentry_action`
 - `url`

### `sentry_change_tracking.success`

Logged at `info` from:
 - `api/integrations/sentry/change_tracking.py:106`

Attributes:
 - `feature_name`
 - `sentry_action`

### `setup.resource.create_failed`

Logged at `info` from:
 - `api/telemetry/mixins.py:27`

Attributes:
 - `field`
 - `reason`
 - `resource.type`

### `trust_relationships.created`

Logged at `info` from:
 - `api/trust_relationships/services.py:63`

Attributes:
 - `organisation.id`
 - `trust_relationship.id`
 - `trust_relationship.issuer`

### `trust_relationships.deleted`

Logged at `info` from:
 - `api/trust_relationships/services.py:109`

Attributes:
 - `organisation.id`
 - `trust_relationship.id`

### `trust_relationships.token.exchanged`

Logged at `info` from:
 - `api/trust_relationships/services.py:234`

Attributes:
 - `organisation.id`
 - `token.sub`
 - `trust_relationship.id`

### `trust_relationships.token.rejected`

Logged at `info` from:
 - `api/trust_relationships/services.py:172`
 - `api/trust_relationships/services.py:176`
 - `api/trust_relationships/services.py:186`
 - `api/trust_relationships/services.py:203`
 - `api/trust_relationships/services.py:208`
 - `api/trust_relationships/services.py:224`
 - `api/trust_relationships/services.py:229`

Attributes:
 - `reason`
 - `token.issuer`

### `trust_relationships.updated`

Logged at `info` from:
 - `api/trust_relationships/services.py:94`

Attributes:
 - `organisation.id`
 - `trust_relationship.id`
 - `trust_relationship.issuer`

### `usage_reporting.run.skipped`

Logged at `debug` from:
 - `api/telemetry/services.py:26`
 - `api/telemetry/services.py:29`
 - `api/telemetry/services.py:32`

Attributes:
 - `reason`

### `usage_reporting.snapshot.errored`

Logged at `exception` from:
 - `api/telemetry/services.py:60`

Attributes:
 - `reason`

### `usage_reporting.snapshot.pushed`

Logged at `info` from:
 - `api/telemetry/control_plane/client.py:49`

Attributes:
 - `status_code`

### `warehouse.connection.connected`

Logged at `info` from:
 - `api/experimentation/services.py:1402`

Attributes:
 - `environment.id`
 - `organisation.id`

### `warehouse.connection.event_names_failed`

Logged at `warning` from:
 - `api/experimentation/warehouses/clickhouse.py:304`
 - `api/experimentation/warehouses/flagsmith.py:278`
 - `api/experimentation/warehouses/postgres.py:461`
 - `api/experimentation/warehouses/snowflake.py:556`

Attributes:
 - `environment.id`
 - `environment.key`
 - `exc_info`

### `warehouse.connection.event_stats_failed`

Logged at `warning` from:
 - `api/experimentation/warehouses/clickhouse.py:343`
 - `api/experimentation/warehouses/postgres.py:500`
 - `api/experimentation/warehouses/snowflake.py:594`

Attributes:
 - `environment.id`
 - `exc_info`

### `warehouse.connection.metric_event_stats_failed`

Logged at `warning` from:
 - `api/experimentation/warehouses/cache.py:93`

Attributes:
 - `environment.id`
 - `exc_info`

### `warehouse.connection.test_event_sent`

Logged at `info` from:
 - `api/experimentation/services.py:1345`

Attributes:
 - `environment.id`
 - `organisation.id`

### `warehouse.connection.verification_failed`

Logged at `warning` from:
 - `api/experimentation/services.py:1377`

Attributes:
 - `environment.id`
 - `exc_info`
 - `organisation.id`

### `warehouse.connection.verification_succeeded`

Logged at `info` from:
 - `api/experimentation/services.py:1387`

Attributes:
 - `environment.id`
 - `organisation.id`

### `warehouse.srm.overallocated`

Logged at `error` from:
 - `api/experimentation/services.py:492`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`

### `warehouse.srm.unkeyed_variant`

Logged at `error` from:
 - `api/experimentation/services.py:478`

Attributes:
 - `environment.id`
 - `experiment.id`
 - `feature.id`

### `workflows.change_request.committed`

Logged at `info` from:
 - `api/core/workflows_services.py:50`

Attributes:
 - `environment.id`
 - `feature_states.count`
 - `is_scheduled`
 - `organisation.id`

### `workflows.missing_live_segment`

Logged at `warning` from:
 - `api/core/workflows_services.py:135`

Attributes:
 - `draft_segment`

### `workflows.segment_revision_created`

Logged at `info` from:
 - `api/core/workflows_services.py:140`

Attributes:
 - `revision_id`
 - `segment_id`

