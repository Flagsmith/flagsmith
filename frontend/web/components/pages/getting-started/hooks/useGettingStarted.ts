import { skipToken } from '@reduxjs/toolkit/query'
import useSelectedOrganisation from 'common/hooks/useSelectedOrganisation'
import { useGetProjectsQuery } from 'common/services/useProject'
import { useGetEnvironmentsQuery } from 'common/services/useEnvironment'
import { useGetProjectFlagsQuery } from 'common/services/useProjectFlag'
import { useFirstEvaluation } from 'components/connect/hooks/useFirstEvaluation'
import {
  PathStep,
  getPathSteps,
} from 'components/pages/getting-started/pathSteps'

export type GettingStarted = {
  projectName: string | null
  steps: PathStep[]
  sdkLabel: string | null
  isLoading: boolean
}

// The first project and environment are the ones onboarding created.
export const useGettingStarted = (): GettingStarted => {
  const organisation = useSelectedOrganisation()
  const { data: projects, isLoading: loadingProjects } = useGetProjectsQuery(
    organisation ? { organisationId: organisation.id } : skipToken,
  )
  const project = projects?.[0]
  const { data: environments, isLoading: loadingEnvironments } =
    useGetEnvironmentsQuery(project ? { projectId: project.id } : skipToken)
  const environmentKey = environments?.results?.[0]?.api_key
  const { data: flags } = useGetProjectFlagsQuery(
    project ? { project: `${project.id}` } : skipToken,
  )
  const feature = flags?.results?.[0]
  const { sdkLabel, status } = useFirstEvaluation({
    environmentKey: environmentKey ?? '',
    skip: !environmentKey,
  })

  return {
    isLoading: !organisation || loadingProjects || loadingEnvironments,
    projectName: project?.name ?? null,
    sdkLabel,
    steps: getPathSteps({
      connected: status === 'connected',
      environmentKey,
      featureId: feature?.id,
      featureName: feature?.name,
      projectId: project?.id,
    }),
  }
}
