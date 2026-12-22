import * as amplitude from '@amplitude/analytics-browser'
import API from 'web/project/api'

jest.mock('@amplitude/analytics-browser', () => ({
  Identify: jest.fn(() => ({ set: jest.fn() })),
  identify: jest.fn(),
  setGroup: jest.fn(),
  setUserId: jest.fn(),
}))
jest.mock('@flagsmith/flagsmith', () => ({
  __esModule: true,
  default: { setTraits: jest.fn().mockResolvedValue(undefined) },
}))
jest.mock('common/data/base/_data', () => ({}))
jest.mock('common/loadChat', () => ({ identifyChatUser: jest.fn() }))
jest.mock('common/project', () => ({
  __esModule: true,
  default: {
    amplitude: 'amplitude-key',
    excludeAnalytics: ['excluded@example.com'],
  },
}))
jest.mock('common/stores/account-store', () => ({
  getOrganisation: () => ({ id: 7 }),
}))
jest.mock('common/utils/utils', () => ({}))
jest.mock('reodotdev', () => ({ loadReoScript: jest.fn() }))

describe('alias', () => {
  beforeAll(() => {
    Object.assign(global, {
      E2E: true,
      document: { location: { href: 'https://app.example.com/' } },
    })
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('adds the organisation to the user who logged in', async () => {
    // Given / When
    await API.alias('user@example.com', { uuid: 'user-uuid' })

    // Then
    expect(amplitude.setUserId).toHaveBeenCalledWith('user-uuid')
    expect(amplitude.setGroup).toHaveBeenCalledWith('organisation', '7')
    expect(
      jest.mocked(amplitude.setUserId).mock.invocationCallOrder[0],
    ).toBeLessThan(jest.mocked(amplitude.setGroup).mock.invocationCallOrder[0])
  })

  it('does not track users excluded from analytics', async () => {
    // Given / When
    await API.alias('excluded@example.com', { uuid: 'user-uuid' })

    // Then
    expect(amplitude.setGroup).not.toHaveBeenCalled()
  })
})
