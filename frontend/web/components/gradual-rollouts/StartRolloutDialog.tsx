import { FC, useEffect, useState } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import FieldLabel from 'components/base/forms/FieldLabel'
import Select from 'components/base/select/Select'
import { BodyText } from 'components/base/typography'
import {
  useGetRolloutsQuery,
  useStartRolloutMutation,
} from 'common/services/useGradualRollouts'
import { AUDIENCES, FEATURES, PEOPLE } from './fixtures'
import Modal from 'components/base/Modal'
import StageTable from './StageTable'
import { Rollout, RolloutPlan } from './types'
import { totalDays } from './utils'
import './GradualRollouts.scss'

type StartRolloutDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  plans: RolloutPlan[]
  initialPlanId?: number
  // Opened from a feature's menu
  initialFeature?: string
  onStarted: (rollout: Rollout) => void
}

const StartRolloutDialog: FC<StartRolloutDialogProps> = ({
  initialFeature,
  initialPlanId,
  onOpenChange,
  onStarted,
  open,
  plans,
}) => {
  const ready = plans.filter((plan) => !plan.isDraft)
  const [planId, setPlanId] = useState<number | null>(null)
  const [feature, setFeature] = useState<string | null>(null)
  const [audience, setAudience] = useState(AUDIENCES[0])
  const [assignee, setAssignee] = useState(PEOPLE[0])
  const [startRollout, { isLoading }] = useStartRolloutMutation()
  const { data: rollouts = [] } = useGetRolloutsQuery()
  // A real flag opened from the Features page joins the fake list
  const planFeatures = plans.find((p) => p.id === planId)?.features ?? []
  // The opened-from feature, then the plan's own features, then the rest
  const featureNames = Array.from(
    new Set([
      ...(initialFeature ? [initialFeature] : []),
      ...planFeatures,
      ...FEATURES,
    ]),
  )
  const busy = new Set(
    rollouts
      .filter((r) => ['running', 'paused', 'scheduled'].includes(r.status))
      .map((r) => r.feature),
  )

  useEffect(() => {
    if (open) {
      setPlanId(initialPlanId ?? ready[0]?.id ?? null)
      setFeature(initialFeature ?? null)
    }
    // Reset only when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const plan = ready.find((p) => p.id === planId)

  // A plan that names its features suggests the first free one
  useEffect(() => {
    if (!open || initialFeature) return
    const suggested = plan?.features?.find((f) => !busy.has(f))
    if (suggested) setFeature(suggested)
    // Only when the chosen plan changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, open])

  const submit = async (schedule: boolean) => {
    if (!planId || !feature) return
    const rollout = await startRollout({
      assignee,
      audience,
      feature,
      planId,
      schedule,
    }).unwrap()
    onOpenChange(false)
    onStarted(rollout)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title='Start a rollout'
      footer={
        <>
          <Button
            theme='secondary'
            disabled={!plan || !feature}
            onClick={() => submit(true)}
          >
            Schedule for later
          </Button>
          <Button
            disabled={!plan || !feature}
            isLoading={isLoading}
            onClick={() => submit(false)}
          >
            Start rollout
          </Button>
        </>
      }
    >
      <div className='gr-col gap-1'>
        <FieldLabel>Plan</FieldLabel>
        <Select
          aria-label='Plan'
          options={ready.map((p) => ({ label: p.name, value: p.id }))}
          emptyMessage='No published plans. Finish a draft plan first.'
          value={planId}
          onChange={setPlanId}
        />
      </div>
      <div className='gr-col gap-1'>
        <FieldLabel>Feature</FieldLabel>
        <Select
          aria-label='Feature'
          searchable
          placeholder='Select a feature'
          options={featureNames.map((f) => ({
            description: busy.has(f) ? 'Already in a rollout' : undefined,
            disabled: busy.has(f),
            label: f,
            value: f,
          }))}
          value={feature}
          onChange={setFeature}
        />
      </div>
      <div className='gr-col gap-1'>
        <FieldLabel>Audience</FieldLabel>
        <Select
          aria-label='Audience'
          searchable
          options={AUDIENCES.map((a) => ({ label: a, value: a }))}
          value={audience}
          onChange={setAudience}
        />
      </div>
      <div className='gr-col gap-1'>
        <FieldLabel>Assigned to</FieldLabel>
        <Select
          aria-label='Assigned to'
          searchable
          options={PEOPLE.map((p) => ({ label: p, value: p }))}
          value={assignee}
          onChange={setAssignee}
        />
      </div>
      {plan && (
        <div className='gr-col gap-2'>
          <div className='d-flex align-items-center justify-content-between gap-2'>
            <BodyText size='sm' weight='semibold'>
              What will happen
            </BodyText>
            <BodyText size='sm' muted>
              Takes about {totalDays(plan.stages)} days
            </BodyText>
          </div>
          <StageTable stages={plan.stages} collapseAfter={3} />
        </div>
      )}
      <Banner type='warning'>
        While a feature is in a rollout, you can't change its settings on the
        Features page. Pause or cancel the rollout first.
      </Banner>
    </Modal>
  )
}

export default StartRolloutDialog
