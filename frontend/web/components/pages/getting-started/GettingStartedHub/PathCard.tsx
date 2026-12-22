import React, { FC } from 'react'
import cn from 'classnames'
import { useHistory } from 'react-router-dom'
import Button from 'components/base/forms/Button'
import Link from 'components/base/link'
import ProgressBar from 'components/base/ProgressBar'
import { BodyText, HeadingText } from 'components/base/typography'
import { CheckCircleFilledIcon } from 'components/icons'
import { PathStep } from 'components/pages/getting-started/pathSteps'

type PathCardProps = {
  steps: PathStep[]
}

type StepActionProps = {
  step: PathStep
  onGo: (to: string) => void
}

// The next step gets the button; later ones stay quiet links.
const StepAction: FC<StepActionProps> = ({ onGo, step }) => {
  const { action, state, to } = step
  if (state === 'done') {
    return (
      <BodyText size='sm' className='gs-path__done'>
        Done
      </BodyText>
    )
  }
  if (to === null) return null
  if (state === 'next') {
    return (
      <Button size='small' onClick={() => onGo(to)}>
        {action}
      </Button>
    )
  }
  return (
    <Link to={to} className='gs-path__link'>
      {action}
    </Link>
  )
}

const PathCard: FC<PathCardProps> = ({ steps }) => {
  const history = useHistory()
  const done = steps.filter((s) => s.state === 'done').length
  return (
    <section className='gs-path gs-reveal' aria-labelledby='gs-path-title'>
      <div className='gs-path__head'>
        <div>
          <HeadingText level={2} size='sm' id='gs-path-title'>
            Your path
          </HeadingText>
          <BodyText size='sm' muted>
            Steps tick on their own as you do them.
          </BodyText>
        </div>
        <div className='gs-path__progress'>
          <BodyText size='sm' muted>
            {done} of {steps.length} done
          </BodyText>
          <ProgressBar
            value={done / steps.length}
            segments={steps.length}
            size='sm'
            decorative
          />
        </div>
      </div>
      <ol className='gs-path__list'>
        {steps.map((step, i) => (
          <li
            key={step.id}
            className={cn('gs-path__step', `gs-path__step--${step.state}`)}
          >
            <span className='gs-path__marker' aria-hidden>
              {step.state === 'done' ? (
                <CheckCircleFilledIcon width={20} />
              ) : (
                i + 1
              )}
            </span>
            <div className='gs-path__text'>
              <BodyText weight='semibold'>{step.title}</BodyText>
              <BodyText size='sm' muted>
                {step.description}
              </BodyText>
            </div>
            <StepAction step={step} onGo={(to) => history.push(to)} />
          </li>
        ))}
      </ol>
    </section>
  )
}

export default PathCard
