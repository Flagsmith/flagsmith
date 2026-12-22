import * as amplitude from '@amplitude/analytics-browser'
import API from 'web/project/api'

jest.mock('@amplitude/analytics-browser', () => ({ setUserId: jest.fn() }))
jest.mock('@flagsmith/flagsmith', () => ({
  __esModule: true,
  default: { logout: jest.fn().mockResolvedValue(undefined) },
}))
jest.mock('common/data/base/_data', () => ({}))
jest.mock('common/loadChat', () => ({ identifyChatUser: jest.fn() }))
jest.mock('common/project', () => ({
  __esModule: true,
  default: { amplitude: 'amplitude-key' },
}))
jest.mock('common/stores/account-store', () => ({}))
jest.mock('common/utils/utils', () => ({}))
jest.mock('reodotdev', () => ({ loadReoScript: jest.fn() }))

describe('reset', () => {
  it('stops attributing events to the user who logged out', async () => {
    // Given / When
    await API.reset()

    // Then
    expect(amplitude.setUserId).toHaveBeenCalledWith(undefined)
  })
})
