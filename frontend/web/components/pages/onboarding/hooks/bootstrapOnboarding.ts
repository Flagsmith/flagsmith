import * as Sentry from '@sentry/browser'
import AppActions from 'common/dispatcher/app-actions'
import { getStore } from 'common/store'
import { organisationService } from 'common/services/useOrganisation'
import { projectService } from 'common/services/useProject'
import {
  environmentService,
  getEnvironments,
} from 'common/services/useEnvironment'
import { projectFlagService } from 'common/services/useProjectFlag'
import { tagService } from 'common/services/useTag'
import {
  Environment,
  PagedResponse,
  ProjectFlag,
  ProjectSummary,
  Tag,
} from 'common/types/responses'
import { SmartDefaults } from './useSmartDefaults'
import { createOrganisationViaAccountStore } from './createOrganisationViaAccountStore'
import {
  createOnboardingFlag,
  ensureOnboardingVariation,
} from './createOnboardingFlag'
import API from 'project/api'
import Constants from 'common/constants'
import { OnboardingPreview } from 'common/utils/onboardingEntry'

type Store = ReturnType<typeof getStore>

const FLAG_NAME = 'show_demo_button'
const DEFAULT_ORG_NAME = 'My organisation'
const DEFAULT_PROJECT_NAME = 'My first project'
const DEV_ENVIRONMENT_NAME = 'Development'
const PROD_ENVIRONMENT_NAME = 'Production'
const PREVIEW_ENVIRONMENT_NAME = 'Onboarding preview'
const ONBOARDING_TAG = {
  color: '#3cb371',
  description: 'Created during onboarding',
  label: 'Onboarding',
}

type ExistingOrg = { id: number; name: string }
type EnsuredOrg = ExistingOrg & { isNew: boolean }

export type BootstrapInput = {
  defaults: SmartDefaults
  existingOrg?: ExistingOrg
  preview?: OnboardingPreview
}

export type OnboardingBootstrap = {
  organisationId: number
  organisationName: string
  project: ProjectSummary
  environment: Environment
  featureName: string
  createdProject: boolean
}

async function ensureOrganisation(
  store: Store,
  { defaults, existingOrg }: BootstrapInput,
): Promise<EnsuredOrg> {
  // Create only when the user has none: the plan org cap rejects extra creates
  // with a 403. Goes through AccountStore so the shell adopts the new org.
  if (existingOrg) {
    return { ...existingOrg, isNew: false }
  }
  const name = defaults.orgName || DEFAULT_ORG_NAME
  const id = await createOrganisationViaAccountStore(name)
  AppActions.selectOrganisation(id)
  store.dispatch(
    organisationService.util.invalidateTags([
      { id: 'LIST', type: 'Organisation' },
    ]),
  )
  return { id, isNew: true, name }
}

async function findExistingProject(
  store: Store,
  organisation: EnsuredOrg,
): Promise<ProjectSummary | undefined> {
  // A brand-new organisation has no projects, so skip the round trip.
  if (organisation.isNew) {
    return undefined
  }
  const projects = await store
    .dispatch(
      projectService.endpoints.getProjects.initiate({
        organisationId: organisation.id,
      }),
    )
    .unwrap()
  return projects?.[0]
}

function createEnvironment(
  store: Store,
  projectId: number,
  name: string,
): Promise<Environment> {
  return store
    .dispatch(
      environmentService.endpoints.createEnvironment.initiate({
        name,
        project: projectId,
      }),
    )
    .unwrap()
}

async function createOnboardingTag(
  store: Store,
  projectId: number,
): Promise<Tag | undefined> {
  try {
    return await store
      .dispatch(
        tagService.endpoints.createTag.initiate({
          projectId,
          tag: ONBOARDING_TAG,
        }),
      )
      .unwrap()
  } catch {
    // Cosmetic: tagging must never block onboarding.
    return undefined
  }
}

// New project: create what the page needs in as few round trips as possible.
// The flag waits for Development: a feature created alongside an environment
// can miss its state there. Production comes last and gets the flag's defaults.
async function setUpNewProject(
  store: Store,
  organisationId: number,
  defaults: SmartDefaults,
): Promise<{
  project: ProjectSummary
  environment: Environment
  flag: ProjectFlag
}> {
  const project = await store
    .dispatch(
      projectService.endpoints.createProject.initiate({
        name: defaults.projectName || DEFAULT_PROJECT_NAME,
        organisation: organisationId,
      }),
    )
    .unwrap()
  API.trackEvent(Constants.events.CREATE_FIRST_PROJECT)
  const [environment, tag] = await Promise.all([
    createEnvironment(store, project.id, DEV_ENVIRONMENT_NAME),
    createOnboardingTag(store, project.id),
  ])
  const flag = await createOnboardingFlag(store, {
    name: FLAG_NAME,
    projectId: project.id,
    tags: tag ? [tag.id] : undefined,
  })
  API.trackEvent(Constants.events.CREATE_FIRST_FEATURE)
  // Not awaited: the page only needs Development. A failure is only reported.
  createEnvironment(store, project.id, PROD_ENVIRONMENT_NAME).catch((error) =>
    Sentry.captureException(error),
  )
  return { environment, flag, project }
}

async function listEnvironments(
  store: Store,
  projectId: number,
): Promise<Environment[]> {
  const envResult = (await getEnvironments(store, {
    projectId,
  })) as { data?: PagedResponse<Environment> }
  return envResult?.data?.results ?? []
}

// A preview gets an environment of its own, so it starts unconnected without
// creating a project, which the plan may cap. Resumed on reload, recreated if
// deleted.
async function ensurePreviewEnvironment(
  store: Store,
  project: ProjectSummary,
  preview: NonNullable<OnboardingPreview>,
): Promise<Environment> {
  if (preview !== 'new') {
    const environments = await listEnvironments(store, project.id)
    const existing = environments.find(
      (env) => env.id === preview.environmentId,
    )
    if (existing) {
      return existing
    }
  }
  // Names are unique per project, and each preview run gets its own.
  const startedAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
  return createEnvironment(
    store,
    project.id,
    `${PREVIEW_ENVIRONMENT_NAME} ${startedAt}`,
  )
}

async function ensureEnvironments(
  store: Store,
  project: ProjectSummary,
): Promise<Environment> {
  const environments = await listEnvironments(store, project.id)
  // Never hand back Production: after a partial setup it can be the only one.
  const devEnvironment =
    environments.find((env) => env.name === DEV_ENVIRONMENT_NAME) ??
    environments.find((env) => env.name !== PROD_ENVIRONMENT_NAME)
  if (devEnvironment) {
    return devEnvironment
  }
  return store
    .dispatch(
      environmentService.endpoints.createEnvironment.initiate({
        name: DEV_ENVIRONMENT_NAME,
        project: project.id,
      }),
    )
    .unwrap()
}

async function findOnboardingTag(
  store: Store,
  projectId: number,
): Promise<Tag | undefined> {
  const tags = await store
    .dispatch(tagService.endpoints.getTags.initiate({ projectId }))
    .unwrap()
  return tags?.find((t) => t.label === ONBOARDING_TAG.label)
}

async function ensureFlag(
  store: Store,
  project: ProjectSummary,
): Promise<ProjectFlag | undefined> {
  const flags = await store
    .dispatch(
      projectFlagService.endpoints.getProjectFlags.initiate({
        project: `${project.id}`,
      }),
    )
    .unwrap()
  const onboardingTag = await findOnboardingTag(store, project.id)
  const existing =
    (onboardingTag &&
      flags?.results?.find((f) => f.tags?.includes(onboardingTag.id))) ||
    flags?.results?.find((f) => f.name === FLAG_NAME)
  if (existing) {
    if (existing.name === FLAG_NAME) {
      await ensureOnboardingVariation(store, existing)
    }
    return existing
  }
  const isFirstFeature = !flags?.results?.length
  const created = await createOnboardingFlag(store, {
    name: FLAG_NAME,
    projectId: project.id,
  })
  if (isFirstFeature) {
    API.trackEvent(Constants.events.CREATE_FIRST_FEATURE)
  }
  return created
}

async function ensureOnboardingTag(
  store: Store,
  project: ProjectSummary,
  flag: ProjectFlag,
): Promise<void> {
  try {
    const tag =
      (await findOnboardingTag(store, project.id)) ??
      (await store
        .dispatch(
          tagService.endpoints.createTag.initiate({
            projectId: project.id,
            tag: ONBOARDING_TAG,
          }),
        )
        .unwrap())
    if (tag && !flag.tags?.includes(tag.id)) {
      await store
        .dispatch(
          projectFlagService.endpoints.updateProjectFlag.initiate({
            body: { ...flag, tags: [...(flag.tags ?? []), tag.id] },
            feature_id: flag.id,
            project_id: project.id,
          }),
        )
        .unwrap()
    }
  } catch {
    // Cosmetic: tagging must never block onboarding.
  }
}

// Returning user with a project: reuse what exists, create only what is missing.
async function resumeExistingProject(
  store: Store,
  project: ProjectSummary,
  preview: OnboardingPreview = null,
): Promise<{
  project: ProjectSummary
  environment: Environment
  flag: ProjectFlag | undefined
}> {
  const environment = preview
    ? await ensurePreviewEnvironment(store, project, preview)
    : await ensureEnvironments(store, project)
  const flag = await ensureFlag(store, project)
  if (flag) {
    await ensureOnboardingTag(store, project, flag)
  }
  return { environment, flag, project }
}

export async function bootstrapOnboarding(
  store: Store,
  input: BootstrapInput,
): Promise<OnboardingBootstrap> {
  const organisation = await ensureOrganisation(store, input)
  const existingProject = await findExistingProject(store, organisation)
  const { environment, flag, project } = existingProject
    ? await resumeExistingProject(store, existingProject, input.preview)
    : await setUpNewProject(store, organisation.id, input.defaults)
  AppActions.refreshOrganisation()
  return {
    createdProject: !existingProject,
    environment,
    featureName: flag?.name ?? FLAG_NAME,
    organisationId: organisation.id,
    organisationName: organisation.name,
    project,
  }
}
