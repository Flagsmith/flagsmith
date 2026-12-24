import * as amplitude from '@amplitude/analytics-browser'
import Project from 'common/project'

/** Counts the user's Amplitude events towards the organisation they are working in. */
export const setAmplitudeOrganisation = (organisationId: number): void => {
  if (Project.amplitude) {
    amplitude.setGroup('organisation', String(organisationId))
  }
}
