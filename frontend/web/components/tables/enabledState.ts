export type EnabledState = 'any' | 'enabled' | 'disabled'

export const ENABLED_OPTIONS: { label: string; value: EnabledState }[] = [
  { label: 'Any', value: 'any' },
  { label: 'Enabled', value: 'enabled' },
  { label: 'Disabled', value: 'disabled' },
]

// The filter stores null for any
export const toEnabledState = (
  enabled: boolean | null | undefined,
): EnabledState => {
  if (enabled === true) return 'enabled'
  if (enabled === false) return 'disabled'
  return 'any'
}

export const fromEnabledState = (state: EnabledState): boolean | null =>
  state === 'any' ? null : state === 'enabled'
