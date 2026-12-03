import Dispatcher from './dispatcher'

const AppActions = Object.assign(
  {},
  {
    createFlag(projectId, environmentId, flag, segmentOverrides) {
      Dispatcher.handleViewAction({
        actionType: Actions.CREATE_FLAG,
        environmentId,
        flag,
        projectId,
        segmentOverrides,
      })
    },

    editEnvironmentFlag(
      projectId,
      environmentId,
      flag,
      projectFlag,
      environmentFlag,
      segmentOverrides,
      mode,
      onComplete,
    ) {
      Dispatcher.handleViewAction({
        actionType: Actions.EDIT_ENVIRONMENT_FLAG,
        environmentFlag,
        environmentId,
        flag,
        mode,
        onComplete,
        projectFlag,
        projectId,
        segmentOverrides,
      })
    },
    editEnvironmentFlagChangeRequest(
      projectId,
      environmentId,
      flag,
      projectFlag,
      environmentFlag,
      segmentOverrides,
      changeRequest,
      commit,
    ) {
      Dispatcher.handleViewAction({
        actionType: Actions.EDIT_ENVIRONMENT_FLAG_CHANGE_REQUEST,
        changeRequest,
        commit,
        environmentFlag,
        environmentId,
        flag,
        projectFlag,
        projectId,
        segmentOverrides,
      })
    },
    editFeature(projectId, flag, onComplete) {
      Dispatcher.handleViewAction({
        actionType: Actions.EDIT_FEATURE,
        flag,
        onComplete,
        projectId,
      })
    },

    editFeatureMv(projectId, flag, onComplete) {
      Dispatcher.handleViewAction({
        actionType: Actions.EDIT_FEATURE_MV,
        flag,
        onComplete,
        projectId,
      })
    },

    refreshFeatures(projectId, environmentId) {
      Dispatcher.handleViewAction({
        actionType: Actions.REFRESH_FEATURES,
        environmentId,
        projectId,
      })
    },
  },
)

export default AppActions
