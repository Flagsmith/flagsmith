import { Environment } from 'common/types/responses'

export const getComparedEnvironment = (
  environments: Environment[],
  key: string | undefined,
): Environment | undefined =>
  environments.find((v) => v.api_key === key) ?? environments[0]
