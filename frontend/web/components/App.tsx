import AsyncStorage from 'common/utils/asyncStorage'
import Utils from 'common/utils/utils'
import API from 'project/api'
import React, { FC, ReactNode, useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import find from 'lodash/find'
import { matchPath, useHistory, useLocation } from 'react-router-dom'
import * as amplitude from '@amplitude/analytics-browser'
import { sessionReplayPlugin } from '@amplitude/plugin-session-replay-browser'
import { needsForcedTwoFactor, useAccount } from 'common/hooks/useAccount'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import { useSession } from 'common/account/useSession'
import TwoFactorPrompt from './SimpleTwoFactor/prompt'
import Maintenance from './Maintenance'
import Blocked from './Blocked'
import AppLoader from './AppLoader'
import ButterBar from './ButterBar'
import AccountSettingsPage from './pages/AccountSettingsPage'
import CurrentProjectGate from './CurrentProjectGate'
import {
  decideOnboardingEntry,
  getStoredOnboardingVariant,
  resolveOnboardingVariant,
} from 'common/utils/onboardingEntry'
import { AUTHORISE_PATH } from 'common/utils/pendingAuthorisation'
import { initFlagsmith } from 'common/flagsmithInit'
import Constants from 'common/constants'
import Project from 'common/project'
import { Subscription } from 'common/types/responses'
import {
  getCurrentOrganisation,
  useCurrentOrganisation,
} from 'common/hooks/useCurrentOrganisation'
import { getCurrentUser } from 'common/hooks/useCurrentUser'
import { StoreStateType } from 'common/store'
import OrganisationLimit from './OrganisationLimit'
import ScrollToTop from './ScrollToTop'
import AnnouncementPerPage from './AnnouncementPerPage'
import Announcement from './Announcement'
import { getBuildVersion } from 'common/services/useBuildVersion'
import Nav from './navigation/Nav'
import { isAllowedWhileBlocked, isOrganisationUsage } from 'web/routePaths'
import 'project/darkMode'

// Idempotent; ConfigProvider used to start it before App rendered.
initFlagsmith()

type ProjectParams = { projectId: string }
type EnvironmentParams = { environmentId: string; projectId: string }

type LastEnv = {
  environmentId: string
  orgId: number
  projectId: string
}

const ENVIRONMENT_PATH = '/project/:projectId/environment/:environmentId'
const PROJECT_PATH = '/project/:projectId'

const getProjectId = (pathname: string): number | false => {
  const match = matchPath<EnvironmentParams>(pathname, {
    exact: false,
    path: ENVIRONMENT_PATH,
    strict: false,
  })
  const match2 = matchPath<ProjectParams>(pathname, {
    exact: false,
    path: PROJECT_PATH,
    strict: false,
  })
  const projectId = match?.params.projectId || match2?.params.projectId
  return !!projectId && parseInt(projectId)
}

const getEnvironmentId = (pathname: string): string | undefined =>
  matchPath<EnvironmentParams>(pathname, {
    exact: false,
    path: ENVIRONMENT_PATH,
    strict: false,
  })?.params.environmentId

// The API sends billing_status, but the shared Subscription type lacks it.
const getBillingStatus = (subscription?: Subscription): string | undefined =>
  subscription &&
  'billing_status' in subscription &&
  typeof subscription.billing_status === 'string'
    ? subscription.billing_status
    : undefined

// Re-renders when the flags change, as the ConfigProvider wrapper did.
const selectConfig = (state: StoreStateType) => state.config

type AppProps = {
  children: ReactNode
}

const App: FC<AppProps> = ({ children }) => {
  const location = useLocation()
  const history = useHistory()
  const account = useAccount()
  const dispatch = useAppDispatch()
  const session = useSession()
  const organisation = useCurrentOrganisation()
  const { error: configError, isLoading } = useSelector(selectConfig)
  const [pin, setPin] = useState('')
  const [twoFactorError, setTwoFactorError] = useState(false)

  // The login redirects resolve asynchronously and must see the latest route.
  const locationRef = useRef(location)
  locationRef.current = location

  const onLogin = () => {
    let redirect = API.getRedirect()
    const invite = API.getInvite()
    if (invite) {
      redirect = `/invite/${invite}`
    }

    const referrer = API.getReferrer()
    let query = ''
    if (referrer) {
      query = `?${Utils.toParam(referrer)}`
    }

    if (account.ephemeralToken) {
      return
    }

    // The consent screen is a destination, not a stop on the way to one, so
    // never redirect away from it. Creating an organisation re-fires this while
    // the organisation list is still refreshing, and the branch below would
    // then yank the user off a request they were about to authorise.
    if (locationRef.current.pathname.startsWith(AUTHORISE_PATH)) {
      return
    }

    // A signup with a consent request waiting keeps its redirect cookie
    // through the branch below: onboarding provisions the organisation the
    // client needs, then answers the request itself.
    if (!getCurrentOrganisation() && !invite) {
      // New users with no organisation go through the single-page onboarding
      // flow when it's enabled - it creates the organisation itself, so it
      // replaces the legacy /create page. Everyone else still gets /create.
      // The entry decision is made under a server-assigned anonymous
      // identity whose identifier later becomes the organisation's
      // targeting key, so bucketing never diverges from this decision.
      // Capped at 2s: a degraded flags API falls back to the legacy page
      // instead of blocking the redirect.
      const storedVariant = getStoredOnboardingVariant()
      const deciding = !storedVariant && !!getCurrentUser()?.isGettingStarted
      let timedOut = false
      Promise.race([
        deciding
          ? decideOnboardingEntry(getCurrentUser()?.email).catch(() => null)
          : Promise.resolve(null),
        new Promise<null>((resolve) =>
          setTimeout(() => {
            timedOut = true
            resolve(null)
          }, 2000),
        ),
      ]).then((decision) => {
        if (deciding && !decision) {
          API.trackEvent({
            ...Constants.events.ONBOARDING_ENTRY_FALLBACK,
            extra: { reason: timedOut ? 'timeout' : 'error' },
          })
        }
        // Only an accepted decision is persisted: a decision losing the
        // race must not store its assignment after routing has happened.
        const variant = resolveOnboardingVariant(storedVariant, decision)
        // Label both arms at the decision, before control's /create step.
        if (storedVariant || decision) {
          API.trackTraits({ onboarding_variant: variant })
        }
        // Restore the logged-in identity for the rest of the app.
        Promise.resolve(API.flagsmithIdentify()).catch(() => {})
        if (variant === 'single_page') {
          history.replace('/getting-started')
        } else {
          history.replace(`/create${query}`)
        }
      })
      return
    }

    // Redirect on login
    const pathname = locationRef.current.pathname
    if (
      pathname === '/' ||
      pathname === '/widget' ||
      pathname === '/saml' ||
      (pathname.includes('/oauth') &&
        !pathname.startsWith('/oauth/authorize')) ||
      pathname === '/login' ||
      pathname === '/signup'
    ) {
      if (redirect) {
        API.setRedirect('')
        history.replace(redirect)
      } else {
        AsyncStorage.getItem('lastEnv').then((res: string | null) => {
          const { pathname: currentPathname, search } = locationRef.current
          if (search.includes('github-redirect')) {
            history.replace(`/github-setup${search}`)
            return
          }
          if (res) {
            const lastEnv: LastEnv = JSON.parse(res)
            const lastOrg = find(getCurrentUser()?.organisations, {
              id: lastEnv.orgId,
            })
            if (!lastOrg) {
              history.replace('/organisations')
              return
            }

            const org = getCurrentOrganisation()
            if (
              !org ||
              (org.id !== lastOrg.id && getEnvironmentId(currentPathname))
            ) {
              session.selectOrganisation(lastOrg.id)
            }

            history.replace(
              `/project/${lastEnv.projectId}/environment/${lastEnv.environmentId}/features`,
            )
            return
          }

          if (getCurrentUser()?.isGettingStarted) {
            history.replace('/getting-started')
          } else {
            history.replace(Utils.getOrganisationHomePage())
          }
        })
      }
    }
  }

  const onLogout = () => {
    if (document.location.href.includes('saml?')) {
      return
    }
    history.replace('/')
  }

  // Effects read the latest handlers without re-running on every render.
  const onLoginRef = useRef(onLogin)
  onLoginRef.current = onLogin
  const onLogoutRef = useRef(onLogout)
  onLogoutRef.current = onLogout

  useEffect(() => {
    if (Project.amplitude) {
      amplitude.init(Project.amplitude, {
        defaultTracking: true,
        serverZone: 'EU',
      })
      const sessionReplayTracking = sessionReplayPlugin({
        // Replays would otherwise capture customer data on screen (flag values, segment rules, identities)
        privacyConfig: { defaultMaskLevel: 'conservative' },
        sampleRate: 0.5,
      })
      amplitude.add(sessionReplayTracking)
    }
    getBuildVersion({ dispatch }, {})
    if (account.user) {
      onLoginRef.current()
    }
    // Mount only, as componentDidMount was.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loginCountRef = useRef(account.loginCount)
  useEffect(() => {
    if (account.loginCount !== loginCountRef.current) {
      loginCountRef.current = account.loginCount
      onLoginRef.current()
    }
  }, [account.loginCount])

  const logoutCountRef = useRef(account.logoutCount)
  useEffect(() => {
    if (account.logoutCount !== logoutCountRef.current) {
      logoutCountRef.current = account.logoutCount
      onLogoutRef.current()
    }
  }, [account.logoutCount])

  const pathname = location.pathname
  const isOnboardingFlow =
    pathname === '/getting-started' &&
    getStoredOnboardingVariant() === 'single_page'

  // The usage dashboard says the same thing in its own banner, with the
  // detail this one cannot reach.
  const hasOwnQuotaBanner =
    isOrganisationUsage(pathname) &&
    Utils.getFlagsmithHasFeature('usage_dashboard')

  const projectId = getProjectId(pathname)
  const environmentId = getEnvironmentId(pathname)

  if (organisation?.block_access_to_admin && !isAllowedWhileBlocked(pathname)) {
    return <Blocked />
  }
  if (
    Project.maintenance ||
    Utils.getFlagsmithHasFeature('maintenance_mode') ||
    configError ||
    !window.projectOverrides
  ) {
    return <Maintenance />
  }

  if (isLoading || account.status === 'loading') {
    return (
      <div id='login-page'>
        <AppLoader />
      </div>
    )
  }
  if (needsForcedTwoFactor(account)) {
    return <AccountSettingsPage isLoginPage={true} />
  }
  if (document.location.pathname.includes('widget')) {
    return <div>{children}</div>
  }

  const renderContent = () => {
    if (account.twoFactorPrompt) {
      return (
        <div className='col-md-6 push-md-3 mt-5'>
          <TwoFactorPrompt
            pin={pin}
            error={twoFactorError}
            onSubmit={() => {
              setTwoFactorError(false)
              session.twoFactorLogin(pin, () => {
                setTwoFactorError(true)
              })
            }}
            isLoading={account.status === 'saving'}
            onChange={(e: InputEvent) => setPin(Utils.safeParseEventValue(e))}
          />
        </div>
      )
    }

    // Chromeless onboarding: render only the flow - no nav, sidebar or
    // header links - so the user can't navigate away mid-flow. The flow
    // provides its own Skip escape.
    if (isOnboardingFlow) {
      return <div>{children}</div>
    }

    return (
      <Nav
        header={
          <>
            <ButterBar
              projectId={projectId}
              billingStatus={getBillingStatus(organisation?.subscription)}
            />
            {account.user && (
              <>
                {!hasOwnQuotaBanner && organisation && (
                  <OrganisationLimit
                    id={organisation.id}
                    organisationPlan={organisation.subscription?.plan ?? ''}
                  />
                )}
                <div className='container announcement-container'>
                  <div>
                    <Announcement />
                    <AnnouncementPerPage pathname={pathname} />
                  </div>
                </div>
              </>
            )}
          </>
        }
        projectId={projectId || undefined}
        environmentId={environmentId}
      >
        <div>
          <CurrentProjectGate projectId={projectId || undefined}>
            {children}
          </CurrentProjectGate>
        </div>
      </Nav>
    )
  }

  return (
    <>
      {renderContent()}
      <ScrollToTop />
    </>
  )
}

export default App
