import { useSelector } from 'react-redux'
import { getStore, StoreStateType } from 'common/store'
import { projectService } from 'common/services/useProject'
import { environmentService } from 'common/services/useEnvironment'
import { Environment, Project } from 'common/types/responses'

// The project the app is scoped to, set from the route by App.js. Reads come
// from the RTK cache that App.js keeps subscribed for that project.
const selectCurrentProjectId = (state: StoreStateType): number | undefined =>
  state.selectedProject.id

const selectCurrentProject = (state: StoreStateType): Project | undefined => {
  const id = selectCurrentProjectId(state)
  if (id === undefined) return undefined
  return projectService.endpoints.getProject.select({ id })(state).data
}

const selectCurrentEnvironments = (
  state: StoreStateType,
): Environment[] | undefined => {
  const projectId = selectCurrentProjectId(state)
  if (projectId === undefined) return undefined
  return environmentService.endpoints.getEnvironments.select({ projectId })(
    state,
  ).data?.results
}

export const findEnvironmentByKey = (
  environments: Environment[] | undefined,
  apiKey: string | undefined,
): Environment | undefined =>
  environments?.find((env) => env.api_key === apiKey)

export const findEnvironmentById = (
  environments: Environment[] | undefined,
  id: number | string | undefined,
): Environment | undefined =>
  environments?.find((env) => `${env.id}` === `${id}`)

export const getCurrentProjectId = (): number | undefined =>
  selectCurrentProjectId(getStore().getState())

export const getCurrentProject = (): Project | undefined =>
  selectCurrentProject(getStore().getState())

export const getCurrentEnvironments = (): Environment[] | undefined =>
  selectCurrentEnvironments(getStore().getState())

export const getCurrentEnvironment = (
  apiKey: string | undefined,
): Environment | undefined =>
  findEnvironmentByKey(getCurrentEnvironments(), apiKey)

export const useCurrentProjectId = (): number | undefined =>
  useSelector(selectCurrentProjectId)

export const useCurrentProject = (): Project | undefined =>
  useSelector(selectCurrentProject)

export const useCurrentEnvironments = (): Environment[] | undefined =>
  useSelector(selectCurrentEnvironments)

export const useCurrentEnvironment = (
  apiKey: string | undefined,
): Environment | undefined =>
  findEnvironmentByKey(useCurrentEnvironments(), apiKey)

// For code that may run before the project's environments are cached.
export const getEnvironmentIdFromKeyAsync = async (
  projectId: number,
  apiKey: string,
): Promise<number> => {
  const { data } = await getStore().dispatch(
    environmentService.endpoints.getEnvironments.initiate({ projectId }),
  )
  const id = findEnvironmentByKey(data?.results, apiKey)?.id
  if (id === undefined) {
    throw new Error(`Environment ${apiKey} not found in project ${projectId}`)
  }
  return id
}
