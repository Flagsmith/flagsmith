export type StepStatus = 'done' | 'current' | 'upcoming'

// The current step wins; otherwise a step is done when the caller says so,
// or by default when it comes before the current one.
export const getStepStatus = (
  index: number,
  currentIndex: number,
  done?: boolean,
): StepStatus => {
  if (index === currentIndex) return 'current'
  return done ?? index < currentIndex ? 'done' : 'upcoming'
}
