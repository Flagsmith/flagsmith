import { NextStep, getNextStepPath } from 'components/connect/nextSteps'

export type PathStepId = 'connect' | 'flip' | NextStep
export type PathStepState = 'done' | 'next' | 'todo'

export type PathStep = {
  id: PathStepId
  title: string
  description: string
  // What the step's button or link says.
  action: string
  // In-app destination; null while the project or flag is still loading.
  to: string | null
  state: PathStepState
}

type PathInput = {
  // Only the first evaluation is read from data so far; the rest are links.
  connected: boolean
  projectId?: number
  environmentKey?: string
  featureId?: number
  featureName?: string
}

const STEPS: Omit<PathStep, 'to' | 'state'>[] = [
  {
    action: 'Show me',
    description: 'Add the SDK and run your app once. This ticks on its own.',
    id: 'connect',
    title: 'Connect your app',
  },
  {
    action: 'Flip it',
    description: 'Turn your flag on and watch your app change.',
    id: 'flip',
    title: 'Flip a flag',
  },
  {
    action: 'Set up a rollout',
    description: 'Show it to a quarter of your users first.',
    id: 'rollout',
    title: 'Roll out to 25%',
  },
  {
    action: 'Create a test',
    description: 'Compare two versions and keep the winner.',
    id: 'experiment',
    title: 'Run an A/B test',
  },
  {
    action: 'Set a value',
    description: 'Change copy or config without a deploy.',
    id: 'remote-config',
    title: 'Serve a value',
  },
]

const pathFor = (id: PathStepId, input: PathInput): string | null => {
  const { environmentKey, featureId, projectId } = input
  if (projectId === undefined || !environmentKey) return null
  const features = `/project/${projectId}/environment/${environmentKey}/features`
  if (id === 'connect') return `${features}#sdk-setup`
  if (id === 'flip') return features
  return getNextStepPath({ environmentKey, featureId, projectId, step: id })
}

const describe = (
  step: Omit<PathStep, 'to' | 'state'>,
  done: boolean,
  featureName?: string,
): string => {
  if (step.id === 'connect' && done) return 'Your app read your flags.'
  if (step.id === 'flip' && featureName) {
    return `Turn ${featureName} on and watch your app change.`
  }
  return step.description
}

// The first step that isn't done is the next one; everything after waits.
export const getPathSteps = (input: PathInput): PathStep[] => {
  let nextTaken = false
  return STEPS.map((step) => {
    const done = step.id === 'connect' && input.connected
    let state: PathStepState = 'todo'
    if (done) state = 'done'
    else if (!nextTaken) {
      state = 'next'
      nextTaken = true
    }
    const description = describe(step, done, input.featureName)
    return { ...step, description, state, to: pathFor(step.id, input) }
  })
}
