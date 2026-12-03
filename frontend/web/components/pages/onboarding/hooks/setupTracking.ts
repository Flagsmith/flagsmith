type SetupIds = {
  environmentId: number
  organisationId: number
  projectId: number
}

export type SetupFinishedExtra = {
  duration_ms: number
  environment_id: number
  new_organisation: boolean
  organisation_id: number
  project_id: number
}

export type SetupFailedExtra = {
  duration_ms: number
  new_organisation: boolean
}

export const elapsedMs = (since: number, now: number): number =>
  Math.round(now - since)

export const setupFinishedExtra = (
  ids: SetupIds,
  newOrganisation: boolean,
  durationMs: number,
): SetupFinishedExtra => ({
  duration_ms: durationMs,
  environment_id: ids.environmentId,
  new_organisation: newOrganisation,
  organisation_id: ids.organisationId,
  project_id: ids.projectId,
})

export const setupFailedExtra = (
  newOrganisation: boolean,
  durationMs: number,
): SetupFailedExtra => ({
  duration_ms: durationMs,
  new_organisation: newOrganisation,
})
