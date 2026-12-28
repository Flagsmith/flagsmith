import type { ProjectFlag, Res } from 'common/types/responses'
import type { Req } from 'common/types/requests'

// Stands in until the project has a flag, so the snippets still read well.
export const FALLBACK_FEATURE_NAME = 'my_flag'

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

export const getConnectFeatureName = (flags: ProjectFlag[]): string =>
  flags[0]?.name || FALLBACK_FEATURE_NAME

// A Try it out call must never count as the app's first evaluation.
export const isEnvironmentConnected = (
  status: Res['environmentOnboardingStatus'] | undefined,
): boolean => !!status?.first_evaluated_at
