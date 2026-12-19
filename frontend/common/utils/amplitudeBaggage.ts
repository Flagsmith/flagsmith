import * as amplitude from '@amplitude/analytics-browser'

/** W3C baggage that attributes the API's log events to this browser's Amplitude identity. */
export const getAmplitudeBaggage = (): string | undefined => {
  const deviceId = amplitude.getDeviceId()
  const sessionId = amplitude.getSessionId()
  const userId = amplitude.getUserId()
  return (
    [
      ['amplitude.device_id', deviceId],
      ['amplitude.session_id', sessionId],
      ['amplitude.user_id', userId],
    ]
      .filter(([, value]) => value)
      .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
      .join(',') || undefined
  )
}
