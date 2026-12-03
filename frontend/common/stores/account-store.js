import { matchPath } from 'react-router-dom'
import filter from 'lodash/filter'
import find from 'lodash/find'
import findIndex from 'lodash/findIndex'
import get from 'lodash/get'
import { storageGet, storageSet } from 'common/safeLocalStorage'
import {
  clearOnboardingEntry,
  clearOnboardingTargetingKey,
} from 'common/utils/onboardingEntry'
import Dispatcher from 'common/dispatcher/dispatcher'
import BaseStore from './base/_store'
import data from 'common/data/base/_data'
import Constants from 'common/constants'
import { sortBy } from 'lodash'
import Project from 'common/project'
import { getStore } from 'common/store'
import { setSelectedOrganisationId } from 'common/selectedOrganisationSlice'
import { organisationService } from 'common/services/useOrganisation'
import { hideChat, identifyChatUser } from 'common/loadChat'
import { service } from 'common/service'
import { getBuildVersion } from 'common/services/useBuildVersion'
import { createOnboardingSupportOptIn } from 'common/services/useOnboardingSupportOptIn'
import flagsmith from '@flagsmith/flagsmith'
import isFreeEmailDomain from 'common/utils/isFreeEmailDomain'

// Bridge: the current organisation facade reads the RTK Query cache, so every
// change this store makes to the organisations is mirrored there. Remove it
// with this store.
let organisationsSubscription = null
const syncOrganisationsToRtk = () => {
  const organisations = store.model?.organisations
  if (!organisations) return
  const reduxStore = getStore()
  reduxStore.dispatch(
    organisationService.util.upsertQueryEntries([
      {
        arg: {},
        endpointName: 'getOrganisations',
        value: { results: organisations },
      },
    ]),
  )
  // Keeps the entry from being dropped while no component reads it.
  if (!organisationsSubscription) {
    organisationsSubscription = reduxStore.dispatch(
      organisationService.endpoints.getOrganisations.initiate({}),
    )
  }
  if (store.organisation?.id) {
    reduxStore.dispatch(setSelectedOrganisationId(store.organisation.id))
  }
}

const controller = {
  acceptInvite: (id) => {
    store.saving()
    API.setInvite('')
    API.setInviteType('')
    return data
      .post(`${Project.api}users/join/link/${id}/`)
      .catch((error) => {
        if (
          Utils.getFlagsmithHasFeature('verify_seats_limit_for_invite_links') &&
          error.status === 400
        ) {
          API.ajaxHandler(store, error)
          throw error
        }
        return data.post(`${Project.api}users/join/${id}/`)
      })
      .then((res) => {
        // Membership of any organisation spends the onboarding entry
        // decision — a later organisation must not consume a stale key.
        clearOnboardingTargetingKey()
        store.savedId = res.id
        store.model.organisations.push(res)
        syncOrganisationsToRtk()
        const ev = Constants.events.ACCEPT_INVITE(res.name)
        API.postEvent(
          ev.event + (ev.extra ? ` ${ev.extra}` : ''),
          'first_events',
        )
          .catch(() => {})
          .finally(() => {
            AsyncStorage.setItem('user', JSON.stringify(store.model))
            store.saved()
          })
      })
      .catch((e) => {
        API.ajaxHandler(store, e)
      })
  },
  confirmTwoFactor: (pin, onError, isLoginPage) => {
    store.saving()

    return data
      .post(`${Project.api}auth/app/activate/confirm/`, { code: pin })
      .then((res) => {
        store.model.backupCodes = res.backup_codes
        store.model.twoFactorEnabled = true
        store.model.twoFactorConfirmed = true

        store.saved()
        if (isLoginPage) {
          window.location.href = `/organisations`
        }
      })
      .catch((e) => {
        if (onError) {
          onError()
        }
        API.ajaxHandler(store, e)
      })
  },
  createOrganisation: (name, targetingKey) => {
    store.saving()
    if (
      !AccountStore.model?.organisations ||
      !AccountStore.model?.organisations.length
    ) {
      API.trackEvent(Constants.events.CREATE_FIRST_ORGANISATION)
    }
    API.trackEvent(Constants.events.CREATE_ORGANISATION)
    if (API.getReferrer()) {
      // eslint-disable-next-line camelcase
      API.postEvent(`${name} from ${`${API.getReferrer().utm_source}`}`)
      API.trackEvent(
        Constants.events.REFERRER_CONVERSION(API.getReferrer().utm_source),
      )
    } else {
      // eslint-disable-next-line camelcase
      API.postEvent(`${name}`)
    }

    return data
      .post(`${Project.api}organisations/`, {
        name,
        ...(targetingKey ? { targeting_key: targetingKey } : {}),
      })
      .then(async (res) => {
        // Membership of any organisation spends the onboarding entry
        // decision — a later organisation must not consume a stale key.
        clearOnboardingTargetingKey()
        if (store.model) {
          store.model.organisations = store.model.organisations.concat([
            { ...res, role: 'ADMIN' },
          ])
          store.organisation =
            store.model.organisations[store.model.organisations.length - 1]
          syncOrganisationsToRtk()
          AsyncStorage.setItem('user', JSON.stringify(store.model))
          store.savedId = res.id
          store.saved()
        }

        if (Project.linkedinConversionId) {
          window.lintrk?.('track', {
            conversion_id: Project.linkedinConversionId,
          })
        }
      })
  },
  deleteOrganisation: () => {
    API.trackEvent(Constants.events.DELETE_ORGANISATION)
    data
      .delete(`${Project.api}organisations/${store.organisation.id}/`)
      .then(() => {
        store.model.organisations = filter(
          store.model.organisations,
          (org) => org.id !== store.organisation.id,
        )
        store.organisation = store.model.organisations.length
          ? store.model.organisations[0]
          : null
        syncOrganisationsToRtk()
        store.trigger('removed')
        AsyncStorage.setItem('user', JSON.stringify(store.model))
      })
  },
  disableTwoFactor: () => {
    store.saving()
    return data.post(`${Project.api}auth/app/deactivate/`).then(() => {
      store.model.twoFactorEnabled = false
      store.model.twoFactorConfirmed = false
      store.saved()
    })
  },
  editOrganisation: (org) => {
    API.trackEvent(Constants.events.EDIT_ORGANISATION)
    data
      .put(`${Project.api}organisations/${store.organisation.id}/`, org)
      .then((res) => {
        const idx = findIndex(store.model.organisations, {
          id: store.organisation.id,
        })
        if (idx !== -1) {
          store.model.organisations[idx] = res
          store.organisation = res
          syncOrganisationsToRtk()
        }
        store.saved()
      })
  },
  enableTwoFactor: () => {
    store.saving()
    return data.post(`${Project.api}auth/app/activate/`).then((res) => {
      store.model.twoFactor = res
      store.model.twoFactorEnabled = true
      store.saved()
    })
  },
  getOrganisations: (isGettingStarted) =>
    Promise.all([
      data.get(`${Project.api}organisations/`),
      data.get(`${Project.api}auth/users/me/`),
      data.get(`${Project.api}auth/mfa/user-active-methods/`),
    ])
      .then(([res, userRes, methods]) => {
        controller.setUser({
          ...userRes,
          isGettingStarted,
          organisations: res.results,
          twoFactorConfirmed: !!methods.length,
          twoFactorEnabled: !!methods.length,
          twoFactorPrompt: store.ephemeral_token && !!methods.length,
        })
      })
      .catch((e) => API.ajaxHandler(store, e)),
  login: ({ email, isGettingStarted, password }) => {
    store.lastLoginEmail = email
    store.loading()
    data
      .post(`${Project.api}auth/login/`, {
        email,
        password,
      })
      .then((res) => {
        API.trackEvent(Constants.events.LOGIN)
        store.samlOrOauth = false
        if (res.ephemeral_token) {
          store.ephemeral_token = res.ephemeral_token
          store.model = {
            twoFactorEnabled: true,
            twoFactorPrompt: true,
          }
          store.loaded()
          return
        }

        data.setToken(Project.cookieAuthEnabled ? 'true' : res.key)
        return controller.onLogin(isGettingStarted)
      })
      .catch((e) => API.ajaxHandler(store, e))
  },
  oauth: (type, _data) => {
    store.loading()
    API.trackEvent(Constants.events.OAUTH(type))

    data
      .post(
        type === 'saml'
          ? `${Project.api}auth/saml/login/`
          : `${Project.api}auth/oauth/${type}/`,
        {
          ...(_data || {}),
          hubspotutk: API.getCookie('hubspotutk'),
          invite_hash: API.getInvite() || undefined,
          sign_up_type: API.getInviteType(),
        },
      )
      .then((res) => {
        store.samlOrOauth = true
        if (res.ephemeral_token) {
          store.ephemeral_token = res.ephemeral_token
          store.model = {
            twoFactorEnabled: true,
            twoFactorPrompt: true,
          }
          store.loaded()
          return
        }

        data.setToken(Project.cookieAuthEnabled ? 'true' : res.key)
        if (res.is_new_user) {
          try {
            flagsmith.trackEvent('new_signup', {
              metadata: {
                invite: !!API.getInvite(),
                signup_method: type,
              },
            })
          } catch (e) {
            // never let analytics break the login flow
          }
        }
        // Signing up through an identity provider is still a signup, so it
        // gets the same onboarding entry decision as `register` makes.
        return controller.onLogin(!!res.is_new_user && !API.getInvite())
      })
      .catch((e) => API.ajaxHandler(store, e))
  },
  onLogin: (isGettingStarted) => {
    API.setCookie('t', Project.cookieAuthEnabled ? 'true' : data.token)
    return controller.getOrganisations(isGettingStarted)
  },
  register: ({ contact_consent_given, organisation_name, ...user }) => {
    store.pendingEmailVerification = null
    store.saving()
    return data
      .post(
        `${Project.api}auth/users/`,
        {
          ...user,
          hubspotutk: API.getCookie('hubspotutk'),
          invite_hash: API.getInvite() || undefined,
          referrer: API.getReferrer() || '',
          sign_up_type: API.getInviteType(),
        },
        // Lets the API activate E2E signups inline - there is no mailbox to
        // collect a verification link from.
        E2E ? { 'X-E2E-Test-Auth-Token': Project.e2eToken } : {},
      )
      .then(async (res) => {
        const trackSignup = () => {
          API.trackEvent(Constants.events.REGISTER)
          const freeEmailDomain = isFreeEmailDomain(user.email)
          try {
            flagsmith.trackEvent('new_signup', {
              metadata: {
                ...(freeEmailDomain && { domain: user.email.split('@')[1] }),
                free_email_domain: freeEmailDomain,
                invite: !!API.getInvite(),
                signup_method: 'email',
                utm_source: user.utm_data?.utm_source,
              },
            })
          } catch (e) {
            // never let analytics break the signup flow
          }
          if (API.getReferrer()) {
            API.trackEvent(
              Constants.events.REFERRER_REGISTERED(
                API.getReferrer().utm_source,
              ),
            )
          }
        }

        // No session to establish: an inactive account 401s every
        // authenticated request, which logs us straight back out.
        if (!res.is_active) {
          trackSignup()
          // Only `loaded()` clears this, and we never reach it from here.
          store.error = null
          store.pendingEmailVerification = user.email
          store.saved()
          return
        }

        data.setToken(Project.cookieAuthEnabled ? 'true' : res.key)
        trackSignup()
        if (organisation_name) {
          await controller.createOrganisation(organisation_name)
        }
        store.isSaving = false

        if (contact_consent_given) {
          await createOnboardingSupportOptIn(getStore(), {
            hubspot_utk: API.getCookie('hubspotutk'),
          })
        }
        await controller.onLogin(!API.getInvite())

        if (user.superuser) {
          // Creating a superuser will update the version endpoint
          await getBuildVersion(getStore(), {}, { forceRefetch: true })
        }
      })
      .catch((e) => API.ajaxHandler(store, e))
  },

  resetPassword: (uid, token, new_password1, new_password2) => {
    store.saving()
    data
      .post(`${Project.api}auth/users/reset_password_confirm/`, {
        new_password: new_password1,

        re_new_password: new_password2,

        token,
        // data.post(`${Project.api}auth/password/reset/confirm/`, {
        uid,
      })
      .then(() => {
        store.saved()
      })
      .catch((e) => API.ajaxHandler(store, e))
  },

  selectOrganisation: (id) => {
    API.setCookie('organisation', `${id}`)
    store.organisation = find(store.model.organisations, { id })
    getStore().dispatch(setSelectedOrganisationId(id))
    // Keep the org-scoped traits pointing at the organisation on screen, so
    // org-scoped segments are evaluated against it. setTraits rather than
    // identify: the identity is unchanged, so bucketing is undisturbed.
    flagsmith
      .setTraits({
        'organisation.id': String(id),
        'organisation.name': store.organisation?.name ?? '',
        'subscription.plan': store.organisation?.subscription?.plan ?? '',
      })
      .catch(() => {})
    store.changed()
    identifyChatUser()
  },

  setToken: (token) => {
    store.loading()
    store.user = {}

    data.setToken(Project.cookieAuthEnabled ? 'true' : token)
    return controller.onLogin()
  },

  setUser(user) {
    if (user) {
      const sortedOrganisations = sortBy(user.organisations, (v) => {
        return v.name
      })
      user.organisations = sortedOrganisations
      store.model = user
      store.pendingEmailVerification = null
      store.lastLoginEmail = null
      if (user && user.organisations) {
        store.organisation = user.organisations[0]
        const cookiedID = API.getCookie('organisation')
        const pathID = matchPath(document.location.pathname, {
          path: '/organisation/:organisationId',
          strict: false,
        })?.params?.organisationId
        const orgId = parseInt(pathID || cookiedID) || undefined
        if (orgId) {
          const foundOrganisation = user.organisations.find(
            (v) => v.id === orgId,
          )
          if (foundOrganisation) {
            store.organisation = foundOrganisation
            AppActions.getOrganisation(orgId)
          }
        }
        syncOrganisationsToRtk()
      }

      AsyncStorage.setItem('user', JSON.stringify(store.model))
      API.alias(user.email, user)
      API.identify(user && user.email, user)
      store.loaded()
    } else if (!user) {
      store.ephemeral_token = null
      const darkMode = storageGet('dark_mode')
      AsyncStorage.clear()
      if (darkMode) {
        storageSet('dark_mode', darkMode)
      }
      // Before the token check: a 401 clears the token, then lands here.
      clearOnboardingEntry()
      if (!data.token) {
        return
      }
      ;(Project.cookieAuthEnabled && !E2E
        ? data.post(`${Project.api}auth/logout/`, {})
        : Promise.resolve()
      ).finally(() => {
        API.setCookie('t', '')
        data.setToken(null)
        hideChat()
        API.reset().finally(() => {
          store.model = user
          store.organisation = null
          organisationsSubscription = null
          getStore().dispatch(service.util.resetApiState())
          store.trigger('logout')
        })
      })
    }
  },

  twoFactorLogin: (pin, onError) => {
    store.saving()
    return data
      .post(`${Project.api}auth/login/code/`, {
        code: pin,
        ephemeral_token: store.ephemeral_token,
      })
      .then((res) => {
        store.model = null
        API.trackEvent(Constants.events.LOGIN)
        data.setToken(Project.cookieAuthEnabled ? 'true' : res.key)
        store.ephemeral_token = null
        controller.onLogin()
      })
      .catch((e) => {
        if (onError) {
          onError()
        }
        API.ajaxHandler(store, e)
      })
  },

  updateSubscription: (hostedPageId) => {
    data
      .post(
        `${Project.api}organisations/${store.organisation.id}/update-subscription/`,
        { hosted_page_id: hostedPageId },
      )
      .then((res) => {
        try {
          if (res && res.subscription && res.subscription.plan) {
            API.trackEvent(Constants.events.UPGRADE(res.subscription.plan))
            API.postEvent(res.subscription.plan, 'chargebee')
          }
        } catch (e) {}
        controller.getOrganisations().then(() => {
          store.saved()
        })
      })
      .catch((e) => API.ajaxHandler(store, e))
  },
}

const store = Object.assign({}, BaseStore, {
  forced2Factor() {
    if (!store.model || !store.model.organisations) return false

    if (store.model.twoFactorConfirmed) {
      return false
    }

    if (store.samlOrOauth) {
      return false
    }

    return (
      store.getOrganisations() &&
      store.getOrganisations().find((o) => o.force_2fa)
    )
  },
  getActiveOrgPlan() {
    return (
      store.organisation &&
      store.organisation.subscription &&
      store.organisation.subscription.plan
    )
  },
  getDate() {
    return store.getOrganisation() && store.getOrganisation().created_date
  },
  getOrganisation() {
    return store.organisation
  },
  getOrganisationPlan(id) {
    const organisations = store.getOrganisations()
    const organisation = organisations && organisations.find((v) => v.id === id)
    if (organisation) {
      return !!organisation.subscription?.subscription_id
    }
    return null
  },
  getOrganisationRole(id) {
    return (
      store.model &&
      store.model.organisations &&
      get(
        find(store.model.organisations, (org) =>
          id
            ? org.id === id
            : org.id === (store.organisation && store.organisation.id),
        ),
        'role',
      )
    )
  },
  getOrganisations() {
    return store.model && store.model.organisations
  },
  getPaymentMethod() {
    return store.organisation?.subscription?.payment_method
  },
  getPlans() {
    if (!store.model) return []
    return filter(
      store.model.organisations.map(
        (org) => org.subscription && org.subscription.plan,
      ),
      (plan) => !!plan,
    )
  },
  getUser() {
    return store.model
  },
  getUserId() {
    return store.model && store.model.id
  },
  id: 'account',
  isAdmin() {
    const id = store.organisation && store.organisation.id
    return id && store.getOrganisationRole(id) === 'ADMIN'
  },
  isSuper() {
    return store.model && store.model.is_superuser
  },
  lastLoginEmail: null,
  pendingEmailVerification: null,
  setToken(token) {
    data.token = token
  },
  setUser(user) {
    controller.setUser(user)
  },
})

store.dispatcherIndex = Dispatcher.register(store, (payload) => {
  const action = payload.action // this is our action from handleViewAction

  switch (action.actionType) {
    case Actions.SET_USER:
      controller.setUser(action.user)
      break
    case Actions.SET_TOKEN:
      controller.setToken(action.token)
      break
    case Actions.SELECT_ORGANISATION:
      controller.selectOrganisation(action.id)
      break
    case Actions.CREATE_ORGANISATION:
      controller.createOrganisation(action.name, action.targetingKey)
      break
    case Actions.ACCEPT_INVITE:
      controller.acceptInvite(action.id)
      break
    case Actions.DELETE_ORGANISATION:
      controller.deleteOrganisation()
      break
    case Actions.EDIT_ORGANISATION:
      controller.editOrganisation(action.org)
      break
    case Actions.LOGOUT:
      controller.setUser(null)
      break
    case Actions.REGISTER:
      controller.register(action.details, action.isInvite)
      break
    case Actions.RESET_PASSWORD:
      controller.resetPassword(
        action.uid,
        action.token,
        action.new_password1,
        action.new_password2,
      )
      break
    case Actions.LOGIN:
      controller.login(action.details)
      break
    case Actions.GET_ORGANISATIONS:
      controller.getOrganisations()
      break
    case Actions.ENABLE_TWO_FACTOR:
      controller.enableTwoFactor()
      break
    case Actions.CONFIRM_TWO_FACTOR:
      controller.confirmTwoFactor(
        action.pin,
        action.onError,
        action.isLoginPage,
      )
      break
    case Actions.DISABLE_TWO_FACTOR:
      controller.disableTwoFactor()
      break
    case Actions.OAUTH:
      controller.oauth(action.oauthType, action.data)
      break
    case Actions.TWO_FACTOR_LOGIN:
      controller.twoFactorLogin(action.pin, action.onError)
      break
    case Actions.UPDATE_SUBSCRIPTION:
      controller.updateSubscription(action.hostedPageId)
      break
    default:
  }
})

controller.store = store
export default controller.store
