import { FC, useEffect, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import Button from 'components/base/forms/Button'
import { BodyText, HeadingText } from 'components/base/typography'
import { ConfirmModal } from 'components/base/Modal'
import { useRouteContext } from 'components/providers/RouteContext'
import {
  useCreatePlanMutation,
  useGetPlansQuery,
  useGetRolloutsQuery,
  useUpdatePlanMutation,
} from 'common/services/useGradualRollouts'
import Banner from 'components/base/Banner'
import ContentCard from 'components/base/grid/ContentCard'
import PlanPreview from 'components/gradual-rollouts/plan-wizard/PlanPreview'
import StepNav from 'components/gradual-rollouts/plan-wizard/StepNav'
import {
  GeneralStep,
  HealthStep,
  PlanDraft,
  StagesStep,
  SummaryStep,
} from 'components/gradual-rollouts/plan-wizard/steps'
import { DEFAULT_RULES } from 'components/gradual-rollouts/fixtures'
import { planPath, rolloutsPath } from 'components/gradual-rollouts/routes'
import { stagesError } from 'components/gradual-rollouts/utils'
import 'components/gradual-rollouts/GradualRollouts.scss'

const STEPS = [
  { subtitle: 'Name and tags', title: 'General' },
  { subtitle: 'How far and how fast', title: 'Stages' },
  { subtitle: 'What happens when it breaks', title: 'Health' },
  { subtitle: 'Check and create', title: 'Summary' },
]

const EMPTY: PlanDraft = {
  description: '',
  features: [],
  name: '',
  provider: null,
  rules: DEFAULT_RULES,
  stages: [
    { percentage: 10, waitDays: 3 },
    { percentage: 20, waitDays: 7 },
    { percentage: 50, waitDays: null },
  ],
  tags: [],
}

const CreateRolloutPlanPage: FC = () => {
  const { environmentId = '', projectId = 0 } = useRouteContext()
  const history = useHistory()
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  // ?edit= changes a plan in place, ?from= copies it
  const editId = Number(params.get('edit'))
  const fromId = Number(params.get('from'))
  const { data: plans = [] } = useGetPlansQuery()
  const { data: rollouts = [] } = useGetRolloutsQuery()
  const editing = plans.find((p) => p.id === editId)
  const source = editing ?? plans.find((p) => p.id === fromId)
  const toDraft = (): PlanDraft =>
    source
      ? {
          description: source.description,
          features: source.features ?? [],
          name: editing ? source.name : `${source.name} (copy)`,
          provider: source.provider,
          rules: source.rules,
          stages: source.stages,
          tags: source.tags,
        }
      : EMPTY
  const [draft, setDraft] = useState<PlanDraft>(toDraft)
  // Plans may arrive after the first render, e.g. on a fresh page load
  useEffect(() => {
    if (source) setDraft(toDraft())
    // Only when the plan being edited or copied changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source?.id])
  const [step, setStep] = useState(0)
  // An existing plan is complete, so every step can be visited
  const [reached, setReached] = useState(editId ? STEPS.length - 1 : 0)
  const [confirm, setConfirm] = useState<'discard' | 'draft' | null>(null)
  const [createPlan, { isLoading: isCreating }] = useCreatePlanMutation()
  const [updatePlan, { isLoading: isUpdating }] = useUpdatePlanMutation()
  const isLoading = isCreating || isUpdating
  const error = step === 1 ? stagesError(draft.stages) : null
  const listPath = rolloutsPath(projectId, environmentId)
  const isLast = step === STEPS.length - 1

  const goToStep = (next: number) => {
    setStep(next)
    setReached((r) => Math.max(r, next))
  }

  const save = async (isDraft: boolean) => {
    const plan = draft
    const body = { ...plan, isDraft, name: plan.name || 'Untitled plan' }
    const created = editing
      ? await updatePlan({ ...editing, ...body }).unwrap()
      : await createPlan(body).unwrap()
    history.push(
      isDraft ? listPath : planPath(projectId, environmentId, created.id),
    )
  }

  const inUse = editing
    ? rollouts.filter(
        (r) =>
          r.planId === editing.id &&
          ['running', 'paused', 'scheduled'].includes(r.status),
      ).length
    : 0
  let title = 'New plan'
  if (editing) title = `Edit ${editing.name}`
  else if (source) title = 'Duplicate plan'
  let nextLabel = 'Next'
  if (isLast) nextLabel = editing ? 'Save plan' : 'Create plan'

  return (
    <div className='gr-page gr-col gap-4'>
      <HeadingText level={1} size='lg'>
        {title}
      </HeadingText>
      {inUse > 0 && (
        <Banner type='info'>
          {inUse} {inUse === 1 ? 'rollout uses' : 'rollouts use'} this plan.
          Your changes apply to rollouts you start after saving; running ones
          keep the plan they started with.
        </Banner>
      )}
      <div className='gr-wizard'>
        <StepNav
          steps={STEPS}
          current={step}
          reached={reached}
          onSelect={setStep}
        />
        <div className='gr-col'>
          <ContentCard background='white'>
            <HeadingText level={2} size='sm'>
              {STEPS[step].title}
            </HeadingText>
            {step === 0 && <GeneralStep draft={draft} onChange={setDraft} />}
            {step === 1 && <StagesStep draft={draft} onChange={setDraft} />}
            {step === 2 && <HealthStep draft={draft} onChange={setDraft} />}
            {step === 3 && (
              <SummaryStep
                draft={draft}
                author={editing?.author ?? 'Talisson Costa'}
              />
            )}
          </ContentCard>
          <div className='gr-wizard__footer bg-surface-default gr-col gap-2 py-3 mt-3'>
            {/* Next is disabled; say why, even when the stage is off screen */}
            {error && (
              <BodyText size='sm' className='text-danger'>
                {error}
              </BodyText>
            )}
            <div className='gr-col flex-md-row justify-content-between gap-2'>
              <Button
                theme='secondary'
                onClick={() =>
                  step === 0 ? setConfirm('discard') : setStep(step - 1)
                }
              >
                {step === 0 ? 'Cancel' : 'Back'}
              </Button>
              <div className='gr-col flex-md-row align-items-md-center gap-2'>
                <Button theme='secondary' onClick={() => setConfirm('draft')}>
                  Save as draft
                </Button>
                <Button
                  isLoading={isLoading}
                  disabled={(step === 0 && !draft.name.trim()) || !!error}
                  onClick={() => (isLast ? save(false) : goToStep(step + 1))}
                >
                  {nextLabel}
                </Button>
              </div>
            </div>
          </div>
        </div>
        {step < STEPS.length - 1 && <PlanPreview draft={draft} />}
      </div>

      <ConfirmModal
        open={confirm === 'discard'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title='Discard this plan?'
        body="You'll lose what you've entered so far."
        cancelLabel='Keep editing'
        confirmLabel='Discard'
        destructive
        onConfirm={() => history.push(listPath)}
      />
      <ConfirmModal
        open={confirm === 'draft'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title='Save as draft?'
        body='The plan shows on Gradual rollouts as a draft. You can finish it later.'
        confirmLabel='Save draft'
        onConfirm={() => save(true)}
      />
    </div>
  )
}

export default CreateRolloutPlanPage
