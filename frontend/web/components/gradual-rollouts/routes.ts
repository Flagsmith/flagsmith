export const rolloutsPath = (
  projectId: number | string,
  environmentId: string,
) => `/project/${projectId}/environment/${environmentId}/gradual-rollouts`

export const rolloutPath = (
  projectId: number | string,
  environmentId: string,
  rolloutId: number,
) => `${rolloutsPath(projectId, environmentId)}/${rolloutId}`

export const planPath = (
  projectId: number | string,
  environmentId: string,
  planId: number,
) => `${rolloutsPath(projectId, environmentId)}/plans/${planId}`

export const newPlanPath = (
  projectId: number | string,
  environmentId: string,
) => `${rolloutsPath(projectId, environmentId)}/plans/new`

export const plansPath = (projectId: number | string, environmentId: string) =>
  `${rolloutsPath(projectId, environmentId)}/plans`
