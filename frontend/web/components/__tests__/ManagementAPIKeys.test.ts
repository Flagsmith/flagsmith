import { Children, isValidElement, ReactElement, ReactNode } from 'react'
import API from 'project/api'
import { CreateAPIKey } from 'components/ManagementAPIKeys'
import Token from 'components/Token'

jest.mock('project/api', () => ({
  __esModule: true,
  default: { trackEvent: jest.fn() },
}))
jest.mock('common/constants', () => ({
  __esModule: true,
  default: {
    events: {
      CREATE_FORM_OPENED: (resource: string) => ({
        event: 'Create form opened',
        extra: { resource },
      }),
      KEY_COPIED: (key_type: string, location: string) => ({
        event: 'Key copied',
        extra: { key_type, location },
      }),
    },
  },
}))
jest.mock('common/data/base/_data', () => ({}))
jest.mock('common/dispatcher/app-actions', () => ({}))
jest.mock('common/stores/organisation-store', () => ({}))
jest.mock('common/store', () => ({ getStore: jest.fn() }))
jest.mock('common/utils/utils', () => ({ getPlansPermission: () => false }))
jest.mock('common/services/useRoleMasterApiKey', () => ({}))
jest.mock('common/services/useMasterAPIKeyWithMasterAPIKeyRole', () => ({
  getMasterAPIKeyWithMasterAPIKeyRoles: () => new Promise(() => undefined),
}))
jest.mock('components/modals/base/ModalDefault', () => ({
  setInterceptClose: jest.fn(),
  setModalTitle: jest.fn(),
}))
jest.mock('components/Token', () => () => null)
jest.mock('components/JSONReference', () => () => null)
jest.mock('components/messages/SuccessMessage', () => () => null)
jest.mock('components/PageTitle', () => () => null)
jest.mock('components/PlanBasedAccess', () => () => null)
jest.mock('components/DateSelect', () => () => null)
jest.mock('components/MyRoleSelect', () => () => null)
jest.mock('components/PanelSearch', () => () => null)
jest.mock('components/Tooltip', () => () => null)

const findToken = (node: ReactNode): ReactElement<any> | undefined => {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<{ children?: ReactNode }>(child)) continue
    if (child.type === Token) return child
    const token = findToken(child.props.children)
    if (token) return token
  }
}

describe('CreateAPIKey', () => {
  beforeAll(() => {
    Object.assign(globalThis, {
      AccountStore: { getOrganisation: () => ({ id: 1 }) },
    })
  })

  it('tracks the form as opened when creating a key', () => {
    // Given / When
    new CreateAPIKey({}).componentDidMount()

    // Then
    expect(API.trackEvent).toHaveBeenCalledTimes(1)
    expect(API.trackEvent).toHaveBeenCalledWith({
      event: 'Create form opened',
      extra: { resource: 'master_api_key' },
    })
  })

  it('tracks nothing when editing a key', () => {
    // Given / When
    new CreateAPIKey({ isEdit: true, prefix: 'abc' }).componentDidMount()

    // Then
    expect(API.trackEvent).not.toHaveBeenCalled()
  })

  it('tracks a copied key without sending the key', () => {
    // Given
    const form = new CreateAPIKey({})
    form.state = { ...form.state, key: 'secret-key' }

    // When
    findToken(form.render())?.props.onCopied()

    // Then
    expect(API.trackEvent).toHaveBeenCalledTimes(1)
    expect(API.trackEvent).toHaveBeenCalledWith({
      event: 'Key copied',
      extra: { key_type: 'organisation_api_key', location: 'api_key_modal' },
    })
  })
})
