// What a connected flag can do next, shared by the onboarding quest cards and
// the features page banner chips.
export type NextStep = 'rollout' | 'experiment' | 'remote-config'

type NextStepTarget = {
  step: NextStep
  projectId: number
  environmentKey: string
  // Unset or null while the flag is still loading.
  featureId?: number | null
}

// Without a flag, only the experiments page has somewhere to go.
export const getNextStepPath = ({
  environmentKey,
  featureId,
  projectId,
  step,
}: NextStepTarget): string | null => {
  const base = `/project/${projectId}/environment/${environmentKey}`
  if (step === 'experiment') return `${base}/experiments`
  if (featureId === undefined || featureId === null) return null
  // Tab param is the slugified tab label (see TabMenu/Tabs urlParam).
  const tab = step === 'rollout' ? 'segment-overrides' : 'value'
  return `${base}/features?feature=${featureId}&tab=${tab}`
}
