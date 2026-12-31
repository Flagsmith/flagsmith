import { FC, ReactNode } from 'react'
import ProgressBar from 'components/base/ProgressBar'
import SelectableCard from 'components/base/SelectableCard/SelectableCard'
import { BodyText, HeadingText } from 'components/base/typography'
import './OnboardingNextSteps.scss'

export type OnboardingNextStep = 'rollout' | 'experiment' | 'remote-config'

export type OnboardingNextStepsProps = {
  onSelect: (step: OnboardingNextStep) => void
}

// "Ship to a % of your users".
const RolloutPreview: FC = () => <ProgressBar decorative value={0.25} />

// An A/B segmented control, A selected.
const ExperimentPreview: FC = () => (
  <span className='onboarding-next-steps__segmented border d-inline-flex'>
    <BodyText
      inline
      size='xs'
      className='onboarding-next-steps__segment onboarding-next-steps__segment--active'
    >
      A
    </BodyText>
    <BodyText inline size='xs' className='onboarding-next-steps__segment'>
      B
    </BodyText>
  </span>
)

// A value chip: "serve a value, not just on/off".
const RemoteConfigPreview: FC = () => (
  <BodyText
    inline
    size='xs'
    className='onboarding-next-steps__value-pill bg-surface-action-subtle text-action'
  >
    {'"theme": "dark"'}
  </BodyText>
)

const STEPS: {
  key: OnboardingNextStep
  title: string
  description: string
  preview: ReactNode
  caption?: string
}[] = [
  {
    caption: '25% of users',
    description: 'Ship to a % of your users.',
    key: 'rollout',
    preview: <RolloutPreview />,
    title: 'Gradual rollout',
  },
  {
    description: 'A/B test which variant wins.',
    key: 'experiment',
    preview: <ExperimentPreview />,
    title: 'Experiment',
  },
  {
    description: 'Serve a value, not just on/off.',
    key: 'remote-config',
    preview: <RemoteConfigPreview />,
    title: 'Remote config',
  },
]

// "Choose your next quest": the three ways the demo flag can level up, each
// linking to its real config (the page owns where).
const OnboardingNextSteps: FC<OnboardingNextStepsProps> = ({ onSelect }) => (
  <section className='onboarding-next-steps d-flex flex-column mx-0 gap-3'>
    <div className='d-flex flex-column mx-0 gap-1'>
      <HeadingText level={3} size='sm'>
        Choose your next quest
      </HeadingText>
      <BodyText size='sm' muted>
        You&apos;ve built a basic on/off feature toggle. The same flag can
        evolve into any of these, no new code, just configuration.
      </BodyText>
    </div>
    <div className='onboarding-next-steps__row d-flex flex-md-row gap-3'>
      {STEPS.map((step) => (
        <SelectableCard
          key={step.key}
          title={step.title}
          description={step.description}
          onClick={() => onSelect(step.key)}
        >
          <span className='d-flex flex-column mx-0 gap-2 mt-2'>
            {step.preview}
            {step.caption && (
              <BodyText inline size='xs' muted>
                {step.caption}
              </BodyText>
            )}
          </span>
        </SelectableCard>
      ))}
    </div>
  </section>
)

export default OnboardingNextSteps
