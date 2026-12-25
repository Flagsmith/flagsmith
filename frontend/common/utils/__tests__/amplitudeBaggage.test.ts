import * as amplitude from '@amplitude/analytics-browser'
import { getAmplitudeBaggage } from 'common/utils/amplitudeBaggage'

jest.mock('@amplitude/analytics-browser', () => ({
  getDeviceId: jest.fn(),
  getSessionId: jest.fn(),
  getUserId: jest.fn(),
}))

describe('getAmplitudeBaggage', () => {
  beforeEach(() => {
    Object.assign(globalThis, { E2E: false })
  })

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

  it('encodes identifiers so they reach the API unchanged', () => {
    // Given
    jest.mocked(amplitude.getDeviceId).mockReturnValue('a+b/c=,d e')
    jest.mocked(amplitude.getSessionId).mockReturnValue(1700000000000)
    jest.mocked(amplitude.getUserId).mockReturnValue('user;1')

    // When
    const baggage = getAmplitudeBaggage()

    // Then
    expect(baggage).toBe(
      'amplitude.device_id=a%2Bb%2Fc%3D%2Cd%20e,amplitude.session_id=1700000000000,amplitude.user_id=user%3B1',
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

  it('marks E2E test activity so it can be kept out of product analytics', () => {
    // Given
    Object.assign(globalThis, { E2E: true })

    // When
    const baggage = getAmplitudeBaggage()

    // Then
    expect(baggage).toBe('flagsmith.e2e=true')
  })
})
