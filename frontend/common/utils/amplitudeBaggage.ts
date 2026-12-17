import * as amplitude from '@amplitude/analytics-browser'

/** W3C baggage that attributes the API's log events to this browser's Amplitude identity. */
export const getAmplitudeBaggage = (): string | undefined => {
  const deviceId = amplitude.getDeviceId()
  const sessionId = amplitude.getSessionId()
  const userId = amplitude.getUserId()
  const entries: string[] = []
  if (deviceId) entries.push(`amplitude.device_id=${deviceId}`)
  if (sessionId) entries.push(`amplitude.session_id=${sessionId}`)
  if (userId) entries.push(`amplitude.user_id=${userId}`)
  return entries.length ? entries.join(',') : undefined
}
