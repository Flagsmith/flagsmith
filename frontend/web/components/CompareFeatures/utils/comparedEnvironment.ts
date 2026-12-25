import { Environment } from 'common/types/responses'

// Compare against the chosen environment, or the first one until a choice is made
export const getComparedEnvironment = (
  environments: Environment[],
  key: string | undefined,
): Environment | undefined =>
  environments.find((v) => v.api_key === key) ?? environments[0]
