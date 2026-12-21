import React, { FC, ReactNode } from 'react'
import cn from 'classnames'
import Icon from 'components/icons/Icon'
import SelectableCard from 'components/base/SelectableCard/SelectableCard'
import { BodyText, HeadingText } from 'components/base/typography'
import { NextStep } from 'components/connect/nextSteps'
import './OnboardingNextSteps.scss'

export type OnboardingNextStepsProps = {
  // Locked (dimmed, non-interactive) until the app connects, like the flags
  // table - the steps only make sense once the flag is live.
  locked: boolean
  onSelect: (step: NextStep) => void
}

// A 25%-filled track: "ship to a % of your users".
const RolloutPreview: FC = () => (
  <span className='onboarding-next-steps__track'>
    <span className='onboarding-next-steps__track-fill' />
  </span>
)

// An A/B segmented control, A selected.
const ExperimentPreview: FC = () => (
  <span className='onboarding-next-steps__segmented d-inline-flex'>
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
  key: NextStep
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
// linking to its real config (the page owns where). Locked until the app
// connects.
const OnboardingNextSteps: FC<OnboardingNextStepsProps> = ({
  locked,
  onSelect,
}) => (
  <section className='onboarding-next-steps onboarding-next-steps__stack d-flex gap-2'>
    {locked && (
      <BodyText
        inline
        size='xs'
        className='onboarding-next-steps__lock d-flex align-items-center gap-1'
      >
        <Icon name='lock' width={13} />
        Unlocks after your first evaluation
      </BodyText>
    )}
    <div
      className={cn('onboarding-next-steps__stack d-flex gap-3', {
        'onboarding-next-steps__body--locked': locked,
      })}
      inert={locked || undefined}
    >
      <div className='onboarding-next-steps__stack d-flex gap-1'>
        <HeadingText level={2} size='sm'>
          Choose your next quest
        </HeadingText>
        <BodyText size='sm' muted>
          You&apos;ve built a basic on/off feature toggle. The same flag can
          evolve into any of these, no new code, just configuration.
        </BodyText>
      </div>
      <div className='onboarding-next-steps__row d-flex gap-3'>
        {STEPS.map((step) => (
          <SelectableCard
            key={step.key}
            title={step.title}
            description={step.description}
            onClick={() => onSelect(step.key)}
          >
            <span className='onboarding-next-steps__preview onboarding-next-steps__stack d-flex gap-2'>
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
    </div>
  </section>
)

export default OnboardingNextSteps
