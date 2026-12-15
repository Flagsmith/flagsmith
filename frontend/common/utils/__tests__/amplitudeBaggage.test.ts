import * as amplitude from '@amplitude/analytics-browser'
import { getAmplitudeBaggage } from 'common/utils/amplitudeBaggage'

jest.mock('@amplitude/analytics-browser', () => ({
  getDeviceId: jest.fn(),
  getSessionId: jest.fn(),
  getUserId: jest.fn(),
}))

const mockIdentity = (
  deviceId?: string,
  sessionId?: number,
  userId?: string,
) => {
  jest.mocked(amplitude.getDeviceId).mockReturnValue(deviceId)
  jest.mocked(amplitude.getSessionId).mockReturnValue(sessionId)
  jest.mocked(amplitude.getUserId).mockReturnValue(userId)
}

describe('getAmplitudeBaggage', () => {
  it('includes every identifier Amplitude has', () => {
    mockIdentity('device-1', 1700000000000, 'user-uuid')
    expect(getAmplitudeBaggage()).toBe(
      'amplitude.device_id=device-1,amplitude.session_id=1700000000000,amplitude.user_id=user-uuid',
    )
  })

  it('omits the user before sign-in', () => {
    mockIdentity('device-1', 1700000000000, undefined)
    expect(getAmplitudeBaggage()).toBe(
      'amplitude.device_id=device-1,amplitude.session_id=1700000000000',
    )
  })

  it('returns undefined when Amplitude is not initialised', () => {
    mockIdentity(undefined, undefined, undefined)
    expect(getAmplitudeBaggage()).toBeUndefined()
  })
})
