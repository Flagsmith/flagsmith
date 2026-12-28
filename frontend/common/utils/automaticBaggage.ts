/** W3C baggage header for requests that create resources on the user's behalf. */
export const AUTOMATIC_BAGGAGE_HEADERS = { baggage: 'flagsmith.automatic=true' }

export const joinBaggage = (
  ...baggage: (string | null | undefined)[]
): string | undefined => baggage.filter(Boolean).join(',') || undefined
