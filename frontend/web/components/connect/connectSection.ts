import type { ProjectFlag, Res } from 'common/types/responses'

// Stands in until the project has a flag, so the snippets still read well.
export const FALLBACK_FEATURE_NAME = 'my_flag'

// The snippets name a real flag of this project when there is one.
export const getConnectFeatureName = (flags: ProjectFlag[]): string =>
  flags[0]?.name || FALLBACK_FEATURE_NAME

// A test call from Try it out must never stand in for the app's first
// evaluation, so it only shows once the environment has one.
export const isEnvironmentConnected = (
  status: Res['environmentOnboardingStatus'] | undefined,
): boolean => !!status?.first_evaluated_at
