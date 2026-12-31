import { FC, useState } from 'react'
import Button from 'components/base/forms/Button'
import Radio from 'components/base/forms/Radio'
import { BodyText } from 'components/base/typography'
import { useCancelRolloutMutation } from 'common/services/useGradualRollouts'
import Modal from 'components/base/Modal'
import { CancelOutcome, Rollout, RolloutPlan } from './types'
import './GradualRollouts.scss'

type CancelRolloutDialogProps = {
  rollout: Rollout | null
  plan: RolloutPlan | undefined
  onClose: () => void
  onCancelled?: () => void
}

const CancelRolloutDialog: FC<CancelRolloutDialogProps> = ({
  onCancelled,
  onClose,
  plan,
  rollout,
}) => {
  const [outcome, setOutcome] = useState<CancelOutcome>('keep')
  const [cancelRollout, { isLoading }] = useCancelRolloutMutation()
  const percentage = rollout
    ? plan?.stages[rollout.currentStage]?.percentage ?? 0
    : 0

  const confirm = async () => {
    if (!rollout) return
    await cancelRollout({ id: rollout.id, outcome }).unwrap()
    onClose()
    onCancelled?.()
  }

  return (
    <Modal
      open={!!rollout}
      onOpenChange={(open) => !open && onClose()}
      title='Cancel rollout?'
      size='sm'
      footer={
        <>
          <Button theme='secondary' onClick={onClose}>
            Keep rolling out
          </Button>
          <Button isLoading={isLoading} onClick={confirm}>
            Cancel rollout
          </Button>
        </>
      }
    >
      <BodyText muted>
        {rollout?.feature} is at stage {(rollout?.currentStage ?? 0) + 1} and
        shown to {percentage}% of users. Choose what users see once the rollout
        stops.
      </BodyText>
      <div className='gr-col gap-2' role='radiogroup'>
        <Radio
          name='cancel-outcome'
          value='keep'
          checked={outcome === 'keep'}
          onChange={setOutcome}
        >
          Keep it at {percentage}% of users
        </Radio>
        <Radio
          name='cancel-outcome'
          value='off'
          checked={outcome === 'off'}
          onChange={setOutcome}
        >
          Turn it off for everyone
        </Radio>
      </div>
    </Modal>
  )
}

export default CancelRolloutDialog
