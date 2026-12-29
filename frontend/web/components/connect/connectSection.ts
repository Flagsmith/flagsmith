import type { ProjectFlag, Res } from 'common/types/responses'
import type { Req } from 'common/types/requests'

export type ConnectFeatureStatus = 'loading' | 'error' | 'ready'

// The project's oldest flag, so the list's search, sort or page can't change it.
export const getConnectFeatureQuery = (
  projectId: number,
  environmentId: number,
): Req['getFeatureList'] => ({
  environmentId: String(environmentId),
  is_archived: false,
  page_size: 1,
  projectId,
  sort_direction: 'ASC',
  sort_field: 'created_date',
})

// Only a result for the current environment counts, so a failure always shows.
export const getConnectFeatureStatus = ({
  hasData,
  isError,
}: {
  hasData: boolean
  isError: boolean
}): ConnectFeatureStatus => {
  if (hasData) return 'ready'
  return isError ? 'error' : 'loading'
}

// A project with no unarchived flags gets a placeholder name.
export const getConnectFeatureName = (flags: ProjectFlag[]): string =>
  flags[0]?.name || 'my_flag'

// Known to have no evaluation yet. Loading or a failed request is not "pending".
export const isSetupPending = (
  status: Res['environmentOnboardingStatus'] | undefined,
): boolean => status?.first_evaluated_at === null

// A Try it out call must never count as the app's first evaluation.
export const isEnvironmentConnected = (
  status: Res['environmentOnboardingStatus'] | undefined,
): boolean => !!status?.first_evaluated_at
