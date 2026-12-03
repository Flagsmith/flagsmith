import { matchPath } from 'react-router-dom'
import sortBy from 'lodash/sortBy'
import flagsmith from '@flagsmith/flagsmith'
import dataRelay from 'data-relay'
import Project from 'common/project'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import { getStore } from 'common/store'
import { service, setUnauthorisedHandler } from 'common/service'
import { authService } from 'common/services/useAuth'
import { storageGet, storageSet } from 'common/safeLocalStorage'
import {
  clearOnboardingEntry,
  clearOnboardingTargetingKey,
} from 'common/utils/onboardingEntry'
import { setSelectedOrganisationId } from 'common/selectedOrganisationSlice'
import { organisationService } from 'common/services/useOrganisation'
import { hideChat, identifyChatUser } from 'common/loadChat'
import { getBuildVersion } from 'common/services/useBuildVersion'
import { createOnboardingSupportOptIn } from 'common/services/useOnboardingSupportOptIn'
import isFreeEmailDomain from 'common/utils/isFreeEmailDomain'
import { accountActions, SessionUser } from 'common/accountSlice'
import { toFetchError } from 'common/utils/fetchError'
import { Organisation } from 'common/types/responses'
import { OAuthType } from 'common/types/requests'

// Session flows: login, signup, 2FA, organisations and logout. State lives in
// the `account` slice; the organisation list also lives in the RTK cache the
// current-organisation facade reads.

const account = () => getStore().getState().account
const auth = authService.endpoints
const run = getStore().dispatch

const setToken = (token: string | null) => {
  getStore().dispatch(accountActions.setToken(token))
}

const fail = async (e: unknown) => {
  getStore().dispatch(accountActions.accountFailed(await toFetchError(e)))
}

let organisationsSubscription: { unsubscribe: () => void } | null = null

// Keeps the slice and the RTK organisations cache in step, and selects one.
const setOrganisations = (
  organisations: Organisation[],
  selectedId: number | undefined,
) => {
  const sorted = sortBy(organisations, (org) => org.name)
  getStore().dispatch(accountActions.setUserOrganisations(sorted))
  getStore().dispatch(
    organisationService.util.upsertQueryEntries([
      {
        arg: {},
        endpointName: 'getOrganisations',
        value: { count: sorted.length, results: sorted },
      },
    ]),
  )
  // Keeps the entry from being dropped while no component reads it.
  if (!organisationsSubscription) {
    organisationsSubscription = getStore().dispatch(
      organisationService.endpoints.getOrganisations.initiate({}),
    )
  }
  const selected =
    sorted.find((org) => org.id === selectedId) ?? sorted[0] ?? undefined
  if (selected) getStore().dispatch(setSelectedOrganisationId(selected.id))
}

const persistUser = () => {
  AsyncStorage.setItem('user', JSON.stringify(account().user))
}

const organisationIdFromPage = (): number | undefined => {
  const pathId = matchPath<{ organisationId: string }>(
    document.location.pathname,
    { path: '/organisation/:organisationId', strict: false },
  )?.params?.organisationId
  return parseInt(pathId || API.getCookie('organisation') || '') || undefined
}

// The RTK cache is the organisation list everyone reads.
export const getSessionOrganisations = (): Organisation[] =>
  organisationService.endpoints.getOrganisations.select({})(
    getStore().getState(),
  ).data?.results ?? []

const setSessionUser = (user: SessionUser, hasTwoFactor: boolean) => {
  // Organisations first: marking the session loaded makes the shell route,
  // and it needs to see the current organisation when it does.
  setOrganisations(user.organisations, organisationIdFromPage())
  getStore().dispatch(
    accountActions.sessionLoaded({
      hasTwoFactor,
      user: { ...user, organisations: getSessionOrganisations() },
    }),
  )
  persistUser()
  API.alias(user.email, user)
  API.identify(user.email, user)
}

export const loadSession = async (isGettingStarted?: boolean) => {
  try {
    const once = { forceRefetch: true, subscribe: false }
    const [organisations, user, methods] = await Promise.all([
      run(
        organisationService.endpoints.getOrganisations.initiate({}, once),
      ).unwrap(),
      run(auth.getCurrentAccount.initiate(undefined, once)).unwrap(),
      run(auth.getMfaActiveMethods.initiate(undefined, once)).unwrap(),
    ])
    setSessionUser(
      { ...user, isGettingStarted, organisations: organisations.results },
      !!methods.length,
    )
  } catch (e) {
    await fail(e)
  }
}

const startSession = (key: string, isGettingStarted?: boolean) => {
  const token = Project.cookieAuthEnabled ? 'true' : key
  setToken(token)
  API.setCookie('t', token)
  return loadSession(isGettingStarted)
}

// Resumes a session from a stored token.
export const restoreSession = (token: string) => {
  getStore().dispatch(accountActions.accountLoading())
  return startSession(token)
}

export const login = async ({
  email,
  isGettingStarted,
  password,
}: {
  email: string
  password: string
  isGettingStarted?: boolean
}) => {
  getStore().dispatch(accountActions.setLastLoginEmail(email))
  getStore().dispatch(accountActions.accountLoading())
  try {
    const res = await run(auth.login.initiate({ email, password })).unwrap()
    API.trackEvent(Constants.events.LOGIN)
    if (res.ephemeral_token) {
      getStore().dispatch(
        accountActions.awaitingTwoFactor({
          ephemeralToken: res.ephemeral_token,
          samlOrOauth: false,
        }),
      )
      return
    }
    getStore().dispatch(accountActions.setLoginMethod({ samlOrOauth: false }))
    await startSession(res.key, isGettingStarted)
  } catch (e) {
    await fail(e)
  }
}

export const oauthLogin = async (
  type: OAuthType,
  body?: Record<string, unknown>,
) => {
  getStore().dispatch(accountActions.accountLoading())
  API.trackEvent(Constants.events.OAUTH(type))
  try {
    const res = await run(
      auth.oauthLogin.initiate({
        body: {
          ...(body || {}),
          hubspotutk: API.getCookie('hubspotutk'),
          invite_hash: API.getInvite() || undefined,
          sign_up_type: API.getInviteType(),
        },
        type,
      }),
    ).unwrap()
    if (res.ephemeral_token) {
      getStore().dispatch(
        accountActions.awaitingTwoFactor({
          ephemeralToken: res.ephemeral_token,
          samlOrOauth: true,
        }),
      )
      return
    }
    getStore().dispatch(accountActions.setLoginMethod({ samlOrOauth: true }))
    if (res.is_new_user) {
      try {
        flagsmith.trackEvent('new_signup', {
          metadata: { invite: !!API.getInvite(), signup_method: type },
        })
      } catch {
        // Analytics must never break the login flow.
      }
    }
    // Signing up through an identity provider is still a signup.
    await startSession(res.key, !!res.is_new_user && !API.getInvite())
  } catch (e) {
    await fail(e)
  }
}

export const twoFactorLogin = async (pin: string, onError?: () => void) => {
  getStore().dispatch(accountActions.accountSaving())
  try {
    const res = await run(
      auth.loginWithCode.initiate({
        code: pin,
        ephemeral_token: account().ephemeralToken,
      }),
    ).unwrap()
    API.trackEvent(Constants.events.LOGIN)
    await startSession(res.key)
  } catch (e) {
    onError?.()
    await fail(e)
  }
}

export const enableTwoFactor = async () => {
  getStore().dispatch(accountActions.accountSaving())
  try {
    const res = await run(auth.enableTwoFactor.initiate()).unwrap()
    getStore().dispatch(accountActions.twoFactorSetupStarted(res))
  } catch (e) {
    await fail(e)
  }
}

export const confirmTwoFactor = async (
  pin: string,
  onError?: () => void,
  isLoginPage?: boolean,
) => {
  getStore().dispatch(accountActions.accountSaving())
  try {
    const res = await run(
      auth.confirmTwoFactor.initiate({ code: pin }),
    ).unwrap()
    getStore().dispatch(accountActions.twoFactorConfirmed(res.backup_codes))
    if (isLoginPage) {
      window.location.href = `/organisations`
    }
  } catch (e) {
    onError?.()
    await fail(e)
  }
}

export const disableTwoFactor = async () => {
  getStore().dispatch(accountActions.accountSaving())
  try {
    await run(auth.disableTwoFactor.initiate()).unwrap()
    getStore().dispatch(accountActions.twoFactorDisabled())
  } catch (e) {
    await fail(e)
  }
}

export const resetPassword = async (
  uid: string,
  token: string,
  newPassword: string,
  newPasswordConfirm: string,
) => {
  getStore().dispatch(accountActions.accountSaving())
  try {
    await run(
      auth.confirmPasswordReset.initiate({
        new_password: newPassword,
        re_new_password: newPasswordConfirm,
        token,
        uid,
      }),
    ).unwrap()
    getStore().dispatch(accountActions.accountSaved(null))
    return true
  } catch (e) {
    await fail(e)
    return false
  }
}

export type RegisterDetails = {
  email: string
  password: string
  first_name: string
  last_name: string
  organisation_name?: string
  contact_consent_given?: boolean
  superuser?: boolean
  marketing_consent_given?: boolean
  utm_data?: { utm_source?: string }
  [key: string]: unknown
}

export const register = async ({
  contact_consent_given,
  organisation_name,
  ...user
}: RegisterDetails) => {
  getStore().dispatch(accountActions.setPendingEmailVerification(null))
  getStore().dispatch(accountActions.accountSaving())
  try {
    const res = await run(
      auth.register.initiate({
        body: {
          ...user,
          hubspotutk: API.getCookie('hubspotutk'),
          invite_hash: API.getInvite() || undefined,
          referrer: API.getReferrer() || '',
          sign_up_type: API.getInviteType(),
        },
        isE2E: !!E2E,
      }),
    ).unwrap()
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
    } catch {
      // Analytics must never break the signup flow.
    }
    const referrer = API.getReferrer()
    if (referrer) {
      API.trackEvent(Constants.events.REFERRER_REGISTERED(referrer.utm_source))
    }
    // An inactive account 401s every request, so there's no session yet.
    if (!res.is_active) {
      getStore().dispatch(
        accountActions.setPendingEmailVerification(user.email),
      )
      return
    }
    setToken(Project.cookieAuthEnabled ? 'true' : res.key)
    if (organisation_name) {
      await createOrganisation(organisation_name)
    }
    if (contact_consent_given) {
      await createOnboardingSupportOptIn(getStore(), {
        hubspot_utk: API.getCookie('hubspotutk'),
      })
    }
    await startSession(res.key, !API.getInvite())
    if (user.superuser) {
      // Creating a superuser updates the version endpoint.
      await getBuildVersion(getStore(), {}, { forceRefetch: true })
    }
  } catch (e) {
    await fail(e)
  }
}

export const createOrganisation = async (
  name: string,
  targetingKey?: string,
): Promise<number | undefined> => {
  getStore().dispatch(accountActions.accountSaving())
  if (!getSessionOrganisations().length) {
    API.trackEvent(Constants.events.CREATE_FIRST_ORGANISATION)
  }
  API.trackEvent(Constants.events.CREATE_ORGANISATION)
  const referrer = API.getReferrer()
  if (referrer) {
    API.postEvent(`${name} from ${referrer.utm_source}`)
    API.trackEvent(Constants.events.REFERRER_CONVERSION(referrer.utm_source))
  } else {
    API.postEvent(`${name}`)
  }
  try {
    const res = await run(
      auth.createOrganisation.initiate({
        name,
        ...(targetingKey ? { targeting_key: targetingKey } : {}),
      }),
    ).unwrap()
    // Any membership spends the onboarding entry decision.
    clearOnboardingTargetingKey()
    if (account().user) {
      setOrganisations(
        [...getSessionOrganisations(), { ...res, role: 'ADMIN' }],
        res.id,
      )
      persistUser()
      const relayEventKey = Utils.getFlagsmithValue('relay_events_key')
      if (
        Utils.getFlagsmithHasFeature('relay_events_key') &&
        typeof relayEventKey === 'string' &&
        relayEventKey
      ) {
        dataRelay.sendEvent(account().user, { apiKey: relayEventKey })
      }
    }
    getStore().dispatch(accountActions.accountSaved(res.id))
    const conversionId = Project.linkedinConversionId
    if (typeof conversionId === 'number' || typeof conversionId === 'string') {
      window.lintrk?.('track', { conversion_id: conversionId })
    }
    return res.id
  } catch (e) {
    await fail(e)
    return undefined
  }
}

export const acceptInvite = async (id: string) => {
  getStore().dispatch(accountActions.accountSaving())
  API.setInvite('')
  API.setInviteType('')
  try {
    const res = await run(auth.joinOrganisation.initiate({ id, viaLink: true }))
      .unwrap()
      .catch((error: { status?: number | string }) => {
        if (
          Utils.getFlagsmithHasFeature('verify_seats_limit_for_invite_links') &&
          error.status === 400
        ) {
          throw error
        }
        return run(
          auth.joinOrganisation.initiate({ id, viaLink: false }),
        ).unwrap()
      })
    // Any membership spends the onboarding entry decision.
    clearOnboardingTargetingKey()
    setOrganisations([...getSessionOrganisations(), res], res.id)
    const ev = Constants.events.ACCEPT_INVITE(res.name)
    await API.postEvent(
      ev.event + (ev.extra ? ` ${ev.extra}` : ''),
      'first_events',
    )?.catch(() => {})
    persistUser()
    getStore().dispatch(accountActions.accountSaved(res.id))
    return res.id
  } catch (e) {
    await fail(e)
    return undefined
  }
}

export const selectOrganisation = (id: number) => {
  API.setCookie('organisation', `${id}`)
  getStore().dispatch(setSelectedOrganisationId(id))
  const organisation = getSessionOrganisations().find((org) => org.id === id)
  // Keep org-scoped traits on the organisation on screen. setTraits rather
  // than identify: the identity is unchanged, so bucketing is undisturbed.
  flagsmith
    .setTraits({
      'organisation.id': String(id),
      'organisation.name': organisation?.name ?? '',
      'subscription.plan': organisation?.subscription?.plan ?? '',
    })
    .catch(() => {})
  identifyChatUser()
}

// Mirrors an organisation edited or deleted through RTK into the session.
export const replaceSessionOrganisation = (organisation: Organisation) => {
  setOrganisations(
    getSessionOrganisations().map((org) =>
      org.id === organisation.id ? { ...org, ...organisation } : org,
    ),
    getStore().getState().selectedOrganisation.id,
  )
  persistUser()
}

export const removeSessionOrganisation = (id: number) => {
  const remaining = getSessionOrganisations().filter((org) => org.id !== id)
  setOrganisations(remaining, remaining[0]?.id)
  persistUser()
}

// Applies a completed Chargebee checkout to the selected organisation.
export const updateSubscription = async (hostedPageId: string) => {
  const organisationId = getStore().getState().selectedOrganisation.id
  if (!organisationId) return
  try {
    const res = await run(
      auth.updateSubscription.initiate({
        hosted_page_id: hostedPageId,
        organisationId,
      }),
    ).unwrap()
    const plan = res?.subscription?.plan
    if (plan) {
      API.trackEvent(Constants.events.UPGRADE(plan))
      API.postEvent(plan, 'chargebee')
    }
    await loadSession()
    getStore().dispatch(accountActions.accountSaved(null))
  } catch (e) {
    await fail(e)
  }
}

// A 401 from the logout request would otherwise log out again.
let loggingOut = false

export const logout = async () => {
  const darkMode = storageGet('dark_mode')
  AsyncStorage.clear()
  if (darkMode) {
    storageSet('dark_mode', darkMode)
  }
  // Before the token check: a 401 clears the token, then lands here.
  clearOnboardingEntry()
  if (!account().token || loggingOut) {
    return
  }
  loggingOut = true
  try {
    if (Project.cookieAuthEnabled && !E2E) {
      await run(auth.logout.initiate()).unwrap()
    }
  } finally {
    loggingOut = false
    API.setCookie('t', '')
    setToken(null)
    hideChat()
    await API.reset()
    organisationsSubscription?.unsubscribe()
    organisationsSubscription = null
    getStore().dispatch(service.util.resetApiState())
    getStore().dispatch(accountActions.loggedOut())
  }
}

// A 401 on any request ends the session.
setUnauthorisedHandler(() => {
  logout()
})
