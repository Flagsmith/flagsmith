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

export type SkippedProgress = {
  connected: boolean
  installCopied: boolean
  promptCopied: boolean
  snippetCopied: boolean
}

export type SkippedExtra = {
  connected: boolean
  install_copied: boolean
  ms_on_page: number | null
  prompt_copied: boolean
  snippet_copied: boolean
}

// ms_on_page counts from when the page became usable; null if it never did.
export const skippedExtra = (
  progress: SkippedProgress,
  readyAt: number | null,
  now: number,
): SkippedExtra => ({
  connected: progress.connected,
  install_copied: progress.installCopied,
  ms_on_page: readyAt === null ? null : elapsedMs(readyAt, now),
  prompt_copied: progress.promptCopied,
  snippet_copied: progress.snippetCopied,
})
