import { accountActions } from 'common/accountSlice'
import {
  getCurrentOrganisation,
  isOrganisationAdmin,
} from 'common/hooks/useCurrentOrganisation'
import { getCurrentUser } from 'common/hooks/useCurrentUser'
import { AccountModel, Organisation } from 'common/types/responses'
import { getStore } from 'common/store'
import { organisationService } from 'common/services/useOrganisation'
import { setSelectedOrganisationId } from 'common/selectedOrganisationSlice'

const organisation = (role: Organisation['role']): Organisation => ({
  api_limit_grace_period_used: false,
  api_limit_restriction_enabled: false,
  block_access_to_admin: false,
  created_date: '2026-01-01T00:00:00Z',
  force_2fa: false,
  id: 1,
  name: 'Acme',
  num_seats: 1,
  overage_billing_eligible: false,
  persist_trait_data: true,
  restrict_project_create_to_admin: false,
  role,
  stop_serving_flags: false,
  subscription: {
    cancellation_date: null,
    current_billing_period: null,
    customer_id: '',
    has_active_billing_periods: false,
    id: 1,
    max_api_calls: 50000,
    max_seats: 1,
    notes: null,
    payment_method: null,
    plan: null,
    subscription_date: '2026-01-01T00:00:00Z',
    subscription_id: null,
    uuid: 'subscription-uuid',
  },
  webhook_notification_email: null,
})

describe('getCurrentOrganisation', () => {
  const cacheOrganisations = (results: Organisation[]) =>
    getStore().dispatch(
      organisationService.util.upsertQueryEntries([
        {
          arg: {},
          endpointName: 'getOrganisations',
          value: { count: results.length, next: null, previous: null, results },
        },
      ]),
    )

  it('returns the selected organisation', () => {
    cacheOrganisations([organisation('ADMIN')])
    getStore().dispatch(setSelectedOrganisationId(1))
    expect(getCurrentOrganisation()).toEqual(organisation('ADMIN'))
  })

  it('returns undefined when the selected id is not in the list', () => {
    cacheOrganisations([organisation('ADMIN')])
    getStore().dispatch(setSelectedOrganisationId(2))
    expect(getCurrentOrganisation()).toBeUndefined()
  })
})

describe('isOrganisationAdmin', () => {
  it.each([
    ['an admin', organisation('ADMIN'), true],
    ['a user', organisation('USER'), false],
    ['no organisation', undefined, false],
  ])('for %s returns %s', (_, value, expected) => {
    expect(isOrganisationAdmin(value)).toBe(expected)
  })
})

describe('getCurrentUser', () => {
  const user: AccountModel = {
    auth_type: 'EMAIL',
    date_joined: '2026-01-01T00:00:00Z',
    email: 'ada@example.com',
    first_name: 'Ada',
    id: 7,
    is_superuser: false,
    last_name: 'Lovelace',
    organisations: [],
    pylon_email_signature: '',
    sign_up_type: 'NO_INVITE',
    uuid: 'user-uuid',
  }
  it('returns the signed-in user', () => {
    getStore().dispatch(
      accountActions.sessionLoaded({ hasTwoFactor: false, user }),
    )
    expect(getCurrentUser()).toEqual(user)
  })

  it('returns undefined after logout', () => {
    getStore().dispatch(accountActions.loggedOut())
    expect(getCurrentUser()).toBeUndefined()
  })
})
