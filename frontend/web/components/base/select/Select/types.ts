export type SelectValue = string | number

export type SelectOption<V extends SelectValue> = {
  value: V
  label: string
  description?: string
  disabled?: boolean
}
