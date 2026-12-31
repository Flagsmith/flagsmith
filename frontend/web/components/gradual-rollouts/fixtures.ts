import { HealthAction, HealthSeverity, Rollout, RolloutPlan } from './types'

export const SEVERITIES: HealthSeverity[] = [
  'informational',
  'warning',
  'error',
  'critical',
]

export const SEVERITY_LABELS: Record<HealthSeverity, string> = {
  critical: 'Critical',
  error: 'Error',
  informational: 'Informational',
  warning: 'Warning',
}

export const SEVERITY_HINTS: Record<HealthSeverity, string> = {
  critical: 'Stop everything',
  error: 'Users are affected',
  informational: 'Low impact, worth knowing',
  warning: 'Something looks off',
}

export const ACTION_LABELS: Record<HealthAction, string> = {
  cancel: 'Cancel the rollout',
  ignore: 'Ignore and keep going',
  rollback: 'Roll back to the previous stage',
}

export const HEALTH_ACTIONS: HealthAction[] = ['ignore', 'rollback', 'cancel']

export const DEFAULT_RULES: Record<HealthSeverity, HealthAction> = {
  critical: 'cancel',
  error: 'rollback',
  informational: 'ignore',
  warning: 'rollback',
}

export const FEATURES = [
  'dark_mode',
  'announcement',
  'new_navigation',
  'checkout_v2',
  'onboarding_quickstart_flow',
  'usage_dashboard',
]

export const AUDIENCES = [
  'All users in Development',
  'Beta testers',
  'Internal team',
]

export const PEOPLE = ['Myself', 'Asaph Kotzin', 'Kim Gustyr', 'Matt Elwell']

export const PROVIDERS = ['Webhook', 'Grafana', 'Prometheus']

export const initialPlans: RolloutPlan[] = [
  {
    author: 'Asaph Kotzin',
    createdAt: '18 Dec 2026',
    description:
      'Shows a feature to 10% of users, then 20%, then 50%, with a pause between each stage.',
    id: 1,
    isDraft: false,
    lastUsedAt: '2026-12-27',
    name: 'Gradual rollout 10%',
    provider: 'Webhook',
    rules: DEFAULT_RULES,
    stages: [
      { percentage: 10, waitDays: 3 },
      { percentage: 20, waitDays: 7 },
      { percentage: 50, waitDays: null },
    ],
    tags: ['first-rollout', 'gradual'],
    updatedAt: '20 Dec 2026',
  },
  {
    author: 'Kim Gustyr',
    createdAt: '2 Dec 2026',
    description: 'A slow ramp for risky backend changes.',
    id: 2,
    isDraft: false,
    lastUsedAt: '2026-12-29',
    name: 'Careful rollout',
    provider: 'Grafana',
    rules: DEFAULT_RULES,
    stages: [
      { percentage: 5, waitDays: 1 },
      { percentage: 10, waitDays: 2 },
      { percentage: 20, waitDays: 2 },
      { percentage: 30, waitDays: 1 },
      { percentage: 40, waitDays: 1 },
      { percentage: 50, waitDays: 1 },
      { percentage: 60, waitDays: 1 },
      { percentage: 70, waitDays: 1 },
      { percentage: 85, waitDays: 1 },
      { percentage: 100, waitDays: null },
    ],
    tags: ['backend'],
    updatedAt: '2 Dec 2026',
  },
  {
    author: 'Matt Elwell',
    createdAt: '10 Nov 2026',
    description: 'Half the users, then everyone.',
    id: 3,
    isDraft: true,
    lastUsedAt: null,
    name: 'Quick ramp',
    provider: null,
    rules: DEFAULT_RULES,
    stages: [
      { percentage: 50, waitDays: 2 },
      { percentage: 100, waitDays: null },
    ],
    tags: [],
    updatedAt: '11 Nov 2026',
  },
]

const PHASED_PLAN: RolloutPlan = {
  author: 'Asaph Kotzin',
  createdAt: '9 Dec 2026',
  description:
    'Ramps up a little every day instead of jumping, for changes where a slow start matters.',
  id: 4,
  isDraft: false,
  lastUsedAt: null,
  name: 'Phased rollout',
  provider: 'Webhook',
  rules: DEFAULT_RULES,
  stages: [
    {
      percentage: 10,
      ramp: { everyDays: 1, increaseBy: 10, upTo: 50 },
      waitDays: 2,
    },
    { percentage: 60, waitDays: 12, waitUnit: 'hours' },
    {
      percentage: 70,
      ramp: { everyDays: 1, increaseBy: 10, upTo: 100 },
      waitDays: null,
    },
  ],
  tags: ['phased'],
  updatedAt: '9 Dec 2026',
}

initialPlans.push(PHASED_PLAN)

// More plans, so the list page and the recently used row have something to sort
const EXTRA_PLANS: [
  string,
  string,
  string | null,
  boolean,
  string[],
  number[],
][] = [
  [
    'Mobile app release',
    'Kim Gustyr',
    '2026-12-30',
    false,
    ['mobile'],
    [5, 25, 100],
  ],
  ['Weekend freeze', 'Asaph Kotzin', '2026-11-20', false, ['ops'], [10, 100]],
  [
    'Pricing page test',
    'Matt Elwell',
    '2026-12-12',
    false,
    ['growth'],
    [20, 50, 100],
  ],
  ['EU first', 'Kim Gustyr', '2026-10-02', false, ['region'], [15, 40, 100]],
  [
    'Internal dogfood',
    'Myself',
    '2026-12-18',
    false,
    ['internal'],
    [1, 10, 100],
  ],
  [
    'Database migration',
    'Matt Elwell',
    null,
    true,
    ['backend'],
    [5, 10, 25, 50, 100],
  ],
  [
    'Holiday campaign',
    'Asaph Kotzin',
    '2026-09-14',
    false,
    ['marketing'],
    [50, 100],
  ],
  [
    'Search rewrite',
    'Kim Gustyr',
    null,
    false,
    ['backend', 'search'],
    [10, 30, 60, 100],
  ],
]

EXTRA_PLANS.forEach(([name, author, lastUsedAt, isDraft, tags, shares], i) =>
  initialPlans.push({
    author,
    createdAt: `${i + 1} Oct 2026`,
    description: '',
    id: 10 + i,
    isDraft,
    lastUsedAt,
    name,
    provider: isDraft ? null : 'Webhook',
    rules: DEFAULT_RULES,
    stages: shares.map((percentage, s) => ({
      percentage,
      waitDays: s === shares.length - 1 ? null : 2,
    })),
    tags,
    updatedAt: `${i + 1} Oct 2026`,
  }),
)

export const initialRollouts: Rollout[] = [
  {
    assignee: 'Asaph Kotzin',
    audience: 'All users in Development',
    currentStage: 1,
    feature: 'dark_mode',
    health: 'healthy',
    history: [
      {
        at: '25 Dec, 09:00',
        detail: 'Shown to 20% of users',
        title: 'Stage 2 started',
        tone: 'action',
      },
      {
        at: '25 Dec, 09:00',
        detail: 'After 3 days, no health events',
        title: 'Stage 1 finished',
        tone: 'success',
      },
      {
        at: '22 Dec, 09:00',
        detail: 'Shown to 10% of users',
        title: 'Stage 1 started',
        tone: 'action',
      },
      {
        at: '22 Dec, 09:00',
        detail: 'By Asaph Kotzin, using Gradual rollout 10%',
        title: 'Rollout started',
        tone: 'neutral',
      },
    ],
    id: 1,
    nextStageAt: 'in 2 days',
    planId: 1,
    scheduledFor: null,
    startedAt: '22 Dec',
    status: 'running',
  },
  {
    assignee: 'Kim Gustyr',
    audience: 'All users in Development',
    currentStage: 0,
    feature: 'announcement',
    health: 'healthy',
    history: [
      {
        at: '28 Dec, 14:10',
        detail: 'By Asaph Kotzin',
        title: 'Rollout paused',
        tone: 'neutral',
      },
      {
        at: '27 Dec, 10:00',
        detail: 'Shown to 10% of users',
        title: 'Stage 1 started',
        tone: 'action',
      },
    ],
    id: 2,
    nextStageAt: null,
    planId: 1,
    scheduledFor: null,
    startedAt: '27 Dec',
    status: 'paused',
  },
  {
    assignee: 'Myself',
    audience: 'Beta testers',
    currentStage: 0,
    feature: 'new_navigation',
    health: 'healthy',
    history: [
      {
        at: '29 Dec, 16:42',
        detail: 'Starts 6 Jan, 09:00',
        title: 'Rollout scheduled',
        tone: 'neutral',
      },
    ],
    id: 3,
    nextStageAt: null,
    planId: 2,
    scheduledFor: '6 Jan, 09:00',
    startedAt: null,
    status: 'scheduled',
  },
  {
    assignee: 'Matt Elwell',
    audience: 'All users in Development',
    currentStage: 1,
    feature: 'checkout_v2',
    health: 'healthy',
    history: [
      {
        at: '18 Dec, 09:00',
        detail: 'Shown to everyone',
        title: 'Rollout finished',
        tone: 'success',
      },
    ],
    id: 4,
    nextStageAt: null,
    planId: 3,
    scheduledFor: null,
    startedAt: '16 Dec',
    status: 'completed',
  },
]
