// The fields the forms render errors against inline.
const FIELD_NAMES = ['claim_rules', 'issuer', 'name'] as const

export type TrustRelationshipFieldName = (typeof FIELD_NAMES)[number]
export type TrustRelationshipFieldErrors = Partial<
  Record<TrustRelationshipFieldName, string>
>

const isFieldName = (key: string): key is TrustRelationshipFieldName =>
  FIELD_NAMES.includes(key as TrustRelationshipFieldName)

// A DRF error body arrives as {detail: "..."}, {field: ["..."]}, or
// {non_field_errors: ["..."]}. Anything else — an HTML error page served by a
// proxy, say — is not ours to render, so it never leaves this module.
const errorBody = (error: unknown): Record<string, unknown> | undefined => {
  const data = (error as { data?: unknown } | undefined)?.data
  return data && typeof data === 'object' && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : undefined
}

const firstMessage = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    return value
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0]
  }
  return undefined
}

// Claim rule errors are either a message for all rules, or one entry per rule
// keyed by its fields, e.g. [{}, {values: ["..."]}]. The latter names the rule
// and field, as the message alone ("This field...") doesn't.
const claimRulesMessage = (value: unknown): string | undefined => {
  const message = firstMessage(value)
  if (message || !Array.isArray(value)) {
    return message
  }
  for (const [index, rule] of value.entries()) {
    if (rule && typeof rule === 'object') {
      for (const [field, fieldValue] of Object.entries(rule)) {
        const fieldMessage = firstMessage(fieldValue)
        if (fieldMessage) {
          return `Rule ${index + 1} ${field}: ${fieldMessage}`
        }
      }
    }
  }
  return undefined
}

const fieldMessage = (
  name: TrustRelationshipFieldName,
  value: unknown,
): string | undefined =>
  name === 'claim_rules' ? claimRulesMessage(value) : firstMessage(value)

// Extracts the first human-readable message from an error body.
export const trustRelationshipErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  const body = errorBody(error)
  const first = body && firstMessage(Object.values(body)[0])
  return first || fallback
}

// The messages that belong on their own input.
export const trustRelationshipFieldErrors = (
  error: unknown,
): TrustRelationshipFieldErrors => {
  const body = errorBody(error)
  if (!body) {
    return {}
  }
  return FIELD_NAMES.reduce<TrustRelationshipFieldErrors>((errors, name) => {
    const message = fieldMessage(name, body[name])
    return message ? { ...errors, [name]: message } : errors
  }, {})
}

// The alert carries whatever has no field to attach to. Null means every
// message is already rendered inline.
export const trustRelationshipAlertError = (
  error: unknown,
  fallback: string,
): string | null => {
  if (!error) {
    return null
  }
  const body = errorBody(error)
  if (!body || !Object.keys(body).length) {
    return fallback
  }
  // A field whose message can't be extracted, e.g. a nested claim rule
  // error, has nothing rendered inline, so it falls back to the alert.
  const rest = Object.entries(body).filter(
    ([key, value]) => !isFieldName(key) || !fieldMessage(key, value),
  )
  if (!rest.length) {
    return null
  }
  const messages = rest
    .map(([, value]) => firstMessage(value))
    .filter((message): message is string => !!message)
  return messages.length ? messages.join(' ') : fallback
}
