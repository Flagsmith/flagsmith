import * as amplitude from '@amplitude/analytics-browser'

/** W3C baggage that attributes the API's log events to this browser's Amplitude identity, or marks them as E2E test activity. */
export const getAmplitudeBaggage = (): string | undefined => {
  if (E2E) {
    return 'flagsmith.e2e=true'
  }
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
