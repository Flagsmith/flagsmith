import * as amplitude from '@amplitude/analytics-browser'
import { getAmplitudeBaggage } from 'common/utils/amplitudeBaggage'

jest.mock('@amplitude/analytics-browser', () => ({
  getDeviceId: jest.fn(),
  getSessionId: jest.fn(),
  getUserId: jest.fn(),
}))

describe('getAmplitudeBaggage', () => {
  it('identifies the signed-in user, device and session', () => {
    // Given
    jest.mocked(amplitude.getDeviceId).mockReturnValue('device-1')
    jest.mocked(amplitude.getSessionId).mockReturnValue(1700000000000)
    jest.mocked(amplitude.getUserId).mockReturnValue('user-uuid')

    // When
    const baggage = getAmplitudeBaggage()

    // Then
    expect(baggage).toBe(
      'amplitude.device_id=device-1,amplitude.session_id=1700000000000,amplitude.user_id=user-uuid',
    )
  })

  it('identifies the device and session before sign-in', () => {
    // Given
    jest.mocked(amplitude.getDeviceId).mockReturnValue('device-1')
    jest.mocked(amplitude.getSessionId).mockReturnValue(1700000000000)
    jest.mocked(amplitude.getUserId).mockReturnValue(undefined)

    // When
    const baggage = getAmplitudeBaggage()

    // Then
    expect(baggage).toBe(
      'amplitude.device_id=device-1,amplitude.session_id=1700000000000',
    )
  })

  it('sends no baggage when Amplitude is not initialised', () => {
    // Given
    jest.mocked(amplitude.getDeviceId).mockReturnValue(undefined)
    jest.mocked(amplitude.getSessionId).mockReturnValue(undefined)
    jest.mocked(amplitude.getUserId).mockReturnValue(undefined)

    // When
    const baggage = getAmplitudeBaggage()

    // Then
    expect(baggage).toBeUndefined()
  })
})
