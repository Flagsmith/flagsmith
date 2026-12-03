import AsyncStorage from './utils/asyncStorage'
import flagsmith from '@flagsmith/flagsmith'
import Project from './project'
import { getStore } from './store'
import { flagsChanged, flagsFailed } from './configSlice'

let started = false

// Loads Flagsmith's own flags for this app, once.
export const initFlagsmith = () => {
  if (started) return
  started = true
  flagsmith
    .init({
      AsyncStorage,
      api: Project.flagsmithClientAPI,
      cacheFlags: true,
      enableAnalytics: window.E2E ? false : Project.flagsmithAnalytics,
      enableEvents: window.E2E ? false : Project.flagsmithAnalytics,
      environmentID: Project.flagsmith,
      onChange: () => {
        getStore().dispatch(flagsChanged())
      },
      realtime: window.E2E ? false : Project.flagsmithRealtime,
      ...(Project.evaluationAnalyticsServerUrl
        ? {
            evaluationAnalyticsConfig: {
              analyticsServerUrl: Project.evaluationAnalyticsServerUrl,
              autoTrackEvaluations: false,
            },
          }
        : {}),
    })
    .catch(() => {
      getStore().dispatch(flagsFailed())
    })
}
