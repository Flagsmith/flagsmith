import API from 'project/api'
import { useState } from 'react'
import Constants from 'common/constants'
import {
  useCloneEnvironmentMutation,
  useCreateEnvironmentMutation,
  useUpdateEnvironmentMutation,
} from 'common/services/useEnvironment'
import { useCreateIdentitiesMutation } from 'common/services/useIdentity'
import { useCurrentProject } from './useCurrentProject'
import { Environment, Metadata } from 'common/types/responses'

export type CreateProjectEnvironmentInput = {
  name: string
  projectId: number
  description?: string
  metadata?: Metadata[]
  // Copy an existing environment's flags instead of starting empty.
  cloneFromApiKey?: string
}

type CreateState = { isSaving: boolean; error: unknown }

// Creates (or clones) an environment, saves its description and metadata, and
// seeds a sample identity so the identities page isn't empty.
export const useCreateProjectEnvironment = () => {
  const project = useCurrentProject()
  const [createEnvironment] = useCreateEnvironmentMutation()
  const [cloneEnvironment] = useCloneEnvironmentMutation()
  const [updateEnvironment] = useUpdateEnvironmentMutation()
  const [createIdentities] = useCreateIdentitiesMutation()
  const [state, setState] = useState<CreateState>({
    error: null,
    isSaving: false,
  })

  const create = async ({
    cloneFromApiKey,
    description,
    metadata = [],
    name,
    projectId,
  }: CreateProjectEnvironmentInput): Promise<Environment | undefined> => {
    API.trackEvent(Constants.events.CREATE_ENVIRONMENT)
    setState({ error: null, isSaving: true })
    try {
      const created = cloneFromApiKey
        ? await cloneEnvironment({
            apiKey: cloneFromApiKey,
            clone_feature_states_async: true,
            description,
            metadata,
            name,
          }).unwrap()
        : await createEnvironment({
            description,
            metadata,
            name,
            project: projectId,
          }).unwrap()
      const environment = await updateEnvironment({
        body: { description, metadata, name, project: projectId },
        id: created.api_key,
      }).unwrap()
      await createIdentities({
        environmentId: environment.api_key,
        identifiers: [`${name.toLowerCase()}_user_123456`],
        isEdge: !!project?.use_edge_identities,
      }).unwrap()
      setState({ error: null, isSaving: false })
      return environment
    } catch (error) {
      setState({ error, isSaving: false })
      return undefined
    }
  }

  return { create, error: state.error, isSaving: state.isSaving }
}
