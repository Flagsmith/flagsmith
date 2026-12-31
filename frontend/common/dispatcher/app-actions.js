import Dispatcher from './dispatcher'
import BaseAppActions from './base/_app-actions'

const AppActions = Object.assign({}, BaseAppActions, {
  acceptInvite(id) {
    Dispatcher.handleViewAction({
      actionType: Actions.ACCEPT_INVITE,
      id,
    })
  },
  changeUserFlag(identity) {
    Dispatcher.handleViewAction({
      actionType: Actions.CHANGE_USER_FLAG,
      identity,
    })
  },
  confirmTwoFactor(pin, onError, isLoginPage) {
    Dispatcher.handleViewAction({
      actionType: Actions.CONFIRM_TWO_FACTOR,
      isLoginPage,
      onError,
      pin,
    })
  },
  createEnv(data) {
    Dispatcher.handleViewAction({
      actionType: Actions.CREATE_ENV,
      ...data,
    })
  },
  createFlag(projectId, environmentId, flag, segmentOverrides) {
    Dispatcher.handleViewAction({
      actionType: Actions.CREATE_FLAG,
      environmentId,
      flag,
      projectId,
      segmentOverrides,
    })
  },
  createOrganisation(name, targetingKey, isAutomatic) {
    Dispatcher.handleViewAction({
      actionType: Actions.CREATE_ORGANISATION,
      isAutomatic,
      name,
      targetingKey,
    })
  },
  createProject(name) {
    Dispatcher.handleViewAction({
      actionType: Actions.CREATE_PROJECT,
      name,
    })
  },

  deleteEnv(env) {
    Dispatcher.handleViewAction({
      actionType: Actions.DELETE_ENVIRONMENT,
      env,
    })
  },
  deleteOrganisation() {
    Dispatcher.handleViewAction({
      actionType: Actions.DELETE_ORGANISATION,
    })
  },
  deleteProject(id) {
    Dispatcher.handleViewAction({
      actionType: Actions.DELETE_PROJECT,
      id,
    })
  },
  deleteUser(id) {
    Dispatcher.handleViewAction({
      actionType: Actions.DELETE_USER,
      id,
    })
  },
  disableTwoFactor() {
    Dispatcher.handleViewAction({
      actionType: Actions.DISABLE_TWO_FACTOR,
    })
  },
  editEnv(env) {
    Dispatcher.handleViewAction({
      actionType: Actions.EDIT_ENVIRONMENT,
      env,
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

  editOrganisation(org) {
    Dispatcher.handleViewAction({
      actionType: Actions.EDIT_ORGANISATION,
      org,
    })
  },

  editProject(id, project) {
    Dispatcher.handleViewAction({
      actionType: Actions.EDIT_PROJECT,
      id,
      project,
    })
  },
  editUserFlag(params) {
    Dispatcher.handleViewAction({
      actionType: Actions.EDIT_USER_FLAG,
      ...params,
    })
  },
  enableTwoFactor() {
    Dispatcher.handleViewAction({
      actionType: Actions.ENABLE_TWO_FACTOR,
    })
  },
  getIdentity(envId, id) {
    Dispatcher.handleViewAction({
      actionType: Actions.GET_IDENTITY,
      envId,
      id,
    })
  },
  getOrganisation(organisationId) {
    Dispatcher.handleViewAction({
      actionType: Actions.GET_ORGANISATION,
      id: organisationId,
    })
  },
  getProject(projectId) {
    Dispatcher.handleViewAction({
      actionType: Actions.GET_PROJECT,
      projectId,
    })
  },
  invalidateInviteLink(link) {
    Dispatcher.handleViewAction({
      actionType: Actions.INVALIDATE_INVITE_LINK,
      link,
    })
  },
  oauthLogin(oauthType, data) {
    Dispatcher.handleViewAction({
      actionType: Actions.OAUTH,
      data,
      oauthType,
    })
  },
  refreshFeatures(projectId, environmentId) {
    Dispatcher.handleViewAction({
      actionType: Actions.REFRESH_FEATURES,
      environmentId,
      projectId,
    })
  },
  // Without an id, refreshes the organisation the store has loaded, if any.
  refreshOrganisation(organisationId) {
    Dispatcher.handleViewAction({
      actionType: Actions.GET_ORGANISATION,
      force: true,
      id: organisationId,
    })
  },
  removeUserFlag({ cb, environmentId, identity, identityFlag }) {
    Dispatcher.handleViewAction({
      actionType: Actions.REMOVE_USER_FLAG,
      cb,
      environmentId,
      identity,
      identityFlag,
    })
  },
  resetPassword(data) {
    Dispatcher.handleViewAction({
      actionType: Actions.RESET_PASSWORD,
      ...data,
    })
  },
  selectOrganisation(id) {
    Dispatcher.handleViewAction({
      actionType: Actions.SELECT_ORGANISATION,
      id,
    })
  },
  toggleUserFlag(params) {
    Dispatcher.handleViewAction({
      actionType: Actions.TOGGLE_USER_FLAG,
      ...params,
    })
  },
  twoFactorLogin(pin, onError) {
    Dispatcher.handleViewAction({
      actionType: Actions.TWO_FACTOR_LOGIN,
      onError,
      pin,
    })
  },
  updateSubscription(hostedPageId) {
    Dispatcher.handleViewAction({
      actionType: Actions.UPDATE_SUBSCRIPTION,
      hostedPageId,
    })
  },
  updateUserRole(id, role) {
    Dispatcher.handleViewAction({
      actionType: Actions.UPDATE_USER_ROLE,
      id,
      role,
    })
  },
})

export default AppActions
