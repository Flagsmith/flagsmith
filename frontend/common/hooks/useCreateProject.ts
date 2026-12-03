import API from 'project/api'
import { useState } from 'react'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import { useCreateProjectMutation } from 'common/services/useProject'
import { useCreateEnvironmentMutation } from 'common/services/useEnvironment'
import { useCreateIdentitiesMutation } from 'common/services/useIdentity'
import { getOrganisationProjects } from './useOrganisationData'

export type CreatedProject = {
  projectId: number
  // The first environment's api key, where the user lands.
  environmentKey: string
}

type CreateState = { isSaving: boolean; error: unknown }

const DEFAULT_ENVIRONMENT_NAMES = ['Development', 'Production']

const defaultEnvironmentNames = (): string[] => {
  if (
    !Utils.getFlagsmithHasFeature('default_environment_names_for_new_project')
  )
    return DEFAULT_ENVIRONMENT_NAMES
  const raw = Utils.getFlagsmithValue(
    'default_environment_names_for_new_project',
  )
  if (typeof raw !== 'string') return DEFAULT_ENVIRONMENT_NAMES
  const parsed: unknown = JSON.parse(raw)
  return Array.isArray(parsed) &&
    parsed.every((name) => typeof name === 'string')
    ? parsed
    : DEFAULT_ENVIRONMENT_NAMES
}

// Creates a project with its default environments, each seeded with a sample
// identity so the identities page isn't empty.
export const useCreateProject = () => {
  const [createProject] = useCreateProjectMutation()
  const [createEnvironment] = useCreateEnvironmentMutation()
  const [createIdentities] = useCreateIdentitiesMutation()
  const [state, setState] = useState<CreateState>({
    error: null,
    isSaving: false,
  })

  const create = async (
    name: string,
    organisationId: number,
  ): Promise<CreatedProject | undefined> => {
    if (!getOrganisationProjects()?.length) {
      API.trackEvent(Constants.events.CREATE_FIRST_PROJECT)
    }
    API.trackEvent(Constants.events.CREATE_PROJECT)
    setState({ error: null, isSaving: true })
    try {
      const project = await createProject({
        name,
        organisation: organisationId,
      }).unwrap()
      const environments = await Promise.all(
        defaultEnvironmentNames().map(async (envName) => {
          const environment = await createEnvironment({
            name: envName,
            project: project.id,
          }).unwrap()
          await createIdentities({
            environmentId: environment.api_key,
            identifiers: [`${envName}_user_123456`],
            isEdge: !!project.use_edge_identities,
          }).unwrap()
          return environment
        }),
      )
      window.lintrk?.('track', { conversion_id: 16798346 })
      setState({ error: null, isSaving: false })
      return { environmentKey: environments[0].api_key, projectId: project.id }
    } catch (error) {
      setState({ error, isSaving: false })
      return undefined
    }
  }

  return { create, error: state.error, isSaving: state.isSaving }
}
