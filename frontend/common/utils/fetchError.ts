// What an error message shows for a response body.
const fromBody = (status: unknown, body: unknown): unknown => {
  if (status === 500) {
    return 'An unknown error occurred while logging in. Please try again later or contact an administrator.'
  }
  if (body && typeof body === 'object') {
    if ('detail' in body && body.detail) return body.detail
    if ('non_field_errors' in body && Array.isArray(body.non_field_errors)) {
      return body.non_field_errors[0]
    }
  }
  return body
}

// Turns a failed request (an RTK Query error, a fetch Response or an Error)
// into what an error message shows.
export const toFetchError = async (e: unknown): Promise<unknown> => {
  if (typeof e === 'string') return e
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object') {
    const status = 'status' in e ? e.status : undefined
    if ('data' in e && e.data) return fromBody(status, e.data)
    if ('text' in e && typeof e.text === 'function') {
      const text: string = await e.text()
      let body: unknown = text
      try {
        body = JSON.parse(text)
      } catch {
        // Not JSON: keep the text.
      }
      return fromBody(status, body)
    }
  }
  return e
}
