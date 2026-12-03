import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { AccountModel } from './types/responses'

export type SessionUser = AccountModel & {
  // Set on a fresh signup, so the app routes it into onboarding.
  isGettingStarted?: boolean
}

export type TwoFactorSetup = {
  secret: string
  qr_link: string
}

export type AccountStatus = 'idle' | 'loading' | 'saving'

export type AccountState = {
  user: SessionUser | null
  status: AccountStatus
  // A plain message or the API's error body, ready for ErrorMessage.
  error: unknown
  // The last saved entity id (e.g. a new organisation), for callers to route.
  savedId: number | null
  twoFactorEnabled: boolean
  twoFactorConfirmed: boolean
  // Asked for a code mid-login.
  twoFactorPrompt: boolean
  twoFactorSetup: TwoFactorSetup | null
  backupCodes: string[] | null
  // Issued by a login that still needs a 2FA code.
  ephemeralToken: string | null
  // SAML/OAuth logins are exempt from an organisation's forced 2FA.
  samlOrOauth: boolean
  pendingEmailVerification: string | null
  lastLoginEmail: string | null
  // Bumped on every completed login / logout, so the shell can react once.
  loginCount: number
  logoutCount: number
  // The API token, or 'true' when the API authenticates by cookie.
  token: string | null
}

const initialState: AccountState = {
  backupCodes: null,
  ephemeralToken: null,
  error: null,
  lastLoginEmail: null,
  loginCount: 0,
  logoutCount: 0,
  pendingEmailVerification: null,
  samlOrOauth: false,
  savedId: null,
  status: 'idle',
  token: null,
  twoFactorConfirmed: false,
  twoFactorEnabled: false,
  twoFactorPrompt: false,
  twoFactorSetup: null,
  user: null,
}

const accountSlice = createSlice({
  initialState,
  name: 'account',
  reducers: {
    accountFailed(state, action: PayloadAction<unknown>) {
      state.error = action.payload
      state.status = 'idle'
    },
    accountLoading(state) {
      state.error = null
      state.status = 'loading'
    },
    accountSaved(state, action: PayloadAction<number | null>) {
      state.savedId = action.payload
      state.status = 'idle'
    },
    accountSaving(state) {
      state.error = null
      state.status = 'saving'
    },
    awaitingTwoFactor(
      state,
      action: PayloadAction<{ ephemeralToken: string; samlOrOauth: boolean }>,
    ) {
      state.ephemeralToken = action.payload.ephemeralToken
      state.samlOrOauth = action.payload.samlOrOauth
      state.twoFactorEnabled = true
      state.twoFactorPrompt = true
      state.status = 'idle'
    },
    loggedOut(state) {
      // Counters keep counting, so the shell only reacts to real changes.
      return {
        ...initialState,
        loginCount: state.loginCount,
        logoutCount: state.logoutCount + 1,
      }
    },
    sessionLoaded(
      state,
      action: PayloadAction<{ user: SessionUser; hasTwoFactor: boolean }>,
    ) {
      state.user = action.payload.user
      state.twoFactorEnabled = action.payload.hasTwoFactor
      state.twoFactorConfirmed = action.payload.hasTwoFactor
      state.twoFactorPrompt = false
      state.ephemeralToken = null
      state.pendingEmailVerification = null
      state.lastLoginEmail = null
      state.status = 'idle'
      state.loginCount += 1
    },
    setLastLoginEmail(state, action: PayloadAction<string | null>) {
      state.lastLoginEmail = action.payload
    },
    setLoginMethod(state, action: PayloadAction<{ samlOrOauth: boolean }>) {
      state.samlOrOauth = action.payload.samlOrOauth
    },
    setPendingEmailVerification(state, action: PayloadAction<string | null>) {
      state.pendingEmailVerification = action.payload
      state.error = null
      state.status = 'idle'
    },
    setToken(state, action: PayloadAction<string | null>) {
      state.token = action.payload
    },
    setUserOrganisations(
      state,
      action: PayloadAction<SessionUser['organisations']>,
    ) {
      if (state.user) state.user.organisations = action.payload
    },
    twoFactorConfirmed(state, action: PayloadAction<string[]>) {
      state.backupCodes = action.payload
      state.twoFactorEnabled = true
      state.twoFactorConfirmed = true
      state.status = 'idle'
    },
    twoFactorDisabled(state) {
      state.twoFactorEnabled = false
      state.twoFactorConfirmed = false
      state.status = 'idle'
    },
    twoFactorSetupStarted(state, action: PayloadAction<TwoFactorSetup>) {
      state.twoFactorSetup = action.payload
      state.twoFactorEnabled = true
      state.status = 'idle'
    },
  },
})

export const accountActions = accountSlice.actions
export default accountSlice.reducer
