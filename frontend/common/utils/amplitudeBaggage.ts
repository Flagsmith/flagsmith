import * as amplitude from '@amplitude/analytics-browser'

// W3C baggage carrying the browser's Amplitude identity to the API. The API
// copies baggage onto its log events, and the OpenTelemetry collector uses it
// to attribute server-side events to the same Amplitude user, device and
// session as the browser's own events.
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
