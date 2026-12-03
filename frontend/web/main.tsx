import { restoreSession } from 'common/account/session'
import './project/polyfil'
import './project/libs'
import './project/api'
import './project/project-components'
import './styles/styles.scss'
import { BrowserRouter as Router } from 'react-router-dom'
import { Provider } from 'react-redux'
import { getStore } from 'common/store'
import { createBrowserHistory } from 'history'
import { createRoot } from 'react-dom/client'
import ToastMessages from './project/toast'
import routes from './routes'
import Utils from 'common/utils/utils'
import Project from 'common/project'
import { getCurrentUser } from 'common/hooks/useCurrentUser'
import { postEvent } from 'common/services/useEvent'
import { isPendingAuthorisation } from 'common/utils/pendingAuthorisation'
import {
  openModal,
  openModal2,
  openConfirm,
} from './components/modals/base/Modal'

Object.assign(window, { Utils, openConfirm, openModal, openModal2 })

const getContainer = (id: string) => {
  const element = document.getElementById(id)
  if (!element) {
    throw new Error(`Missing #${id} element`)
  }
  return element
}

const params = Utils.fromParam()

if (params.token) {
  API.setCookie('t', params.token)
  document.location = document.location.origin
}

// Render the React application to the DOM
const res = API.getCookie('t')

const event = API.getEvent()
if (event) {
  try {
    postEvent(getStore(), JSON.parse(event))
      .catch(() => {})
      .finally(() => {
        API.setEvent('')
      })
  } catch (e) {}
}

const isInvite = document.location.href.includes('invite')
const isOauth =
  document.location.href.includes('/oauth') &&
  !document.location.pathname.startsWith('/oauth/authorize')
if (res && !isInvite && !isOauth) {
  getStore().dispatch(restoreSession(res))
}

function isPublicURL() {
  const pathname = document.location.pathname

  // /oauth/authorize requires auth (consent screen), but /oauth/:type (callbacks) is public.
  if (pathname.startsWith('/oauth/authorize')) {
    return false
  }

  const publicPaths = [
    '/',
    '/404',
    '/activate',
    '/check-email',
    '/home',
    '/password-reset',
    '/maintenance',
    '/github-setup',
    '/oauth',
    '/register',
    '/saml',
    '/signup',
    '/login',
  ]

  return publicPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  )
}

setTimeout(() => {
  const browserHistory = createBrowserHistory({
    basename: Project.basename || '',
  })

  // redirect before login
  if (!isPublicURL() && !getCurrentUser()) {
    // A consent request already waiting outranks the page being loaded. A
    // reload part-way through onboarding - which its own Try again performs -
    // would otherwise overwrite it and leave the client waiting for ever.
    if (!isPendingAuthorisation(API.getRedirect())) {
      API.setRedirect(
        document.location.pathname + (document.location.search || ''),
      )
    }
    browserHistory.push(
      `/?redirect=${encodeURIComponent(
        document.location.pathname + (document.location.search || ''),
      )}`,
    )
  }

  const root = createRoot(getContainer('app'))
  // The Redux provider sits above the routes, so HOCs wrapping App can read it.
  root.render(
    <Provider store={getStore()}>
      <Router basename={Project.basename || ''}>{routes}</Router>
    </Provider>,
  )
}, 1)

// Setup for toast messages
const toastRoot = createRoot(getContainer('toast'))
toastRoot.render(<ToastMessages />)

if (E2E) {
  document.body.classList.add('disable-transitions')
}

// Enable HMR - React Refresh handles component-level updates
if (module.hot) {
  module.hot.accept()
}
