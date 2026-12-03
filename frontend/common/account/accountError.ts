// Turns a failed request into what ErrorMessage shows, mirroring API.ajaxHandler.
export const toAccountError = async (e: unknown): Promise<unknown> => {
  if (typeof e === 'string') return e
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object') {
    if ('data' in e && e.data) return e.data
    if ('text' in e && typeof e.text === 'function') {
      const status = 'status' in e ? e.status : undefined
      const text: string = await e.text()
      let body: unknown = text
      try {
        body = JSON.parse(text)
      } catch {
        // Not JSON: keep the text.
      }
      if (status === 500) {
        return 'An unknown error occurred while logging in. Please try again later or contact an administrator.'
      }
      if (body && typeof body === 'object') {
        if ('detail' in body && body.detail) return body.detail
        if (
          'non_field_errors' in body &&
          Array.isArray(body.non_field_errors)
        ) {
          return body.non_field_errors[0]
        }
      }
      return body
    }
  }
  return e
}
