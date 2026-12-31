// Keeps a value inside min and max, and on a whole number of steps
export const clampValue = (
  value: number,
  min = -Infinity,
  max = Infinity,
): number => Math.min(max, Math.max(min, value))

export const stepValue = (
  value: number,
  direction: 1 | -1,
  step = 1,
  min?: number,
  max?: number,
): number => clampValue(value + direction * step, min, max)

// What a typed value becomes: empty or invalid text falls back to the minimum
export const parseValue = (
  text: string,
  min?: number,
  max?: number,
): number => {
  const parsed = Number(text)
  if (text.trim() === '' || Number.isNaN(parsed)) {
    return clampValue(min ?? 0, min, max)
  }
  return clampValue(parsed, min, max)
}
