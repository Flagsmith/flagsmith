export type StepStatus = 'done' | 'active' | 'upcoming'

export const getStepStatus = (
  index: number,
  currentStep: number,
  completedSteps: Set<number>,
): StepStatus => {
  if (index === currentStep) return 'active'
  if (completedSteps.has(index)) return 'done'
  return 'upcoming'
}
