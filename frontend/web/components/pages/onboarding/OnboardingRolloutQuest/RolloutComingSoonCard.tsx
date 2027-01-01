import { FC, useState } from 'react'
import flagsmith from '@flagsmith/flagsmith'
import Button from 'components/base/forms/Button'
import Chip from 'components/base/Chip'
import { BodyText, HeadingText } from 'components/base/typography'
import Icon from 'components/icons/Icon'
import { ROLLOUT_BETA_REQUESTED } from './trackRolloutInterest'

export const ROLLOUT_FEEDBACK_URL =
  'mailto:support@flagsmith.com?subject=Gradual%20rollout'

export type RolloutComingSoonCardProps = {
  onNotifyMe: () => void
  onFeedback: () => void
}

// The one thing we don't ship yet: the three steps above in a single action. It
// promises a simpler flow, never the capability.
const RolloutComingSoonCard: FC<RolloutComingSoonCardProps> = ({
  onFeedback,
  onNotifyMe,
}) => {
  // A trait rather than local state, so asking survives a reload and the beta
  // can later be handed out by targeting it. Read at render, as Announcement
  // does, so reopening the quest reflects it; the trait read does not
  // subscribe, so local state covers the click itself.
  const [notified, setNotified] = useState(false)
  const alreadyAsked = notified || !!flagsmith.getTrait(ROLLOUT_BETA_REQUESTED)
  const notifyMe = () => {
    setNotified(true)
    flagsmith.setTrait(ROLLOUT_BETA_REQUESTED, true)
    onNotifyMe()
  }
  return (
    <section className='bg-surface-action-subtle rounded-xl p-4 d-flex flex-column mx-0 gap-2'>
      {/* Accent rather than the design's solid purple: there is no inverse
          text token, and white on the dark-mode action surface is ~3.2:1. */}
      <Chip variant='accent' size='xs' className='align-self-start'>
        <Icon name='flash' width={12} />
        Coming soon
      </Chip>
      <HeadingText level={3} size='sm'>
        We’re making gradual rollouts one-click
      </HeadingText>
      <BodyText size='sm' muted>
        Automatically release according to a schedule, without manual editing of
        segments. Want early access?
      </BodyText>
      <div className='d-flex align-items-center gap-3'>
        {alreadyAsked ? (
          <BodyText
            inline
            size='sm'
            className='d-inline-flex align-items-center gap-2 text-action'
          >
            <Icon name='checkmark-circle' width={16} />
            Thanks, we’ll be in touch.
          </BodyText>
        ) : (
          <Button onClick={notifyMe}>
            <Icon name='bell' width={14} />
            Notify me
          </Button>
        )}
        {/* No target: a mailto in a new tab leaves a blank tab behind. */}
        <Button variant='text' href={ROLLOUT_FEEDBACK_URL} onClick={onFeedback}>
          Tell us what you need
        </Button>
      </div>
    </section>
  )
}

export default RolloutComingSoonCard
