import { FC } from 'react'
import cn from 'classnames'
import Button from 'components/base/forms/Button'
import DropdownMenu, { DropdownMenuItem } from 'components/base/DropdownMenu'
import FieldError from 'components/base/forms/FieldError'
import InlinePillToggle from 'components/base/forms/InlinePillToggle'
import NumberInput from 'components/base/forms/NumberInput'
import { BodyText } from 'components/base/typography'
import RolloutSlider from 'components/experiments/RolloutSlider'
import {
  PlanStage,
  StageRamp,
  WaitUnit,
} from 'components/gradual-rollouts/types'
import { stageEnd, stageIssue } from 'components/gradual-rollouts/utils'
import 'components/gradual-rollouts/GradualRollouts.scss'

type StagesEditorProps = {
  stages: PlanStage[]
  onChange: (stages: PlanStage[]) => void
}

const WAIT_UNITS: { label: string; value: WaitUnit }[] = [
  { label: 'days', value: 'days' },
  { label: 'hours', value: 'hours' },
]

// One connected timeline: each stage is a row on the line, and the wait
// before the next stage sits on the line between them.
const StagesEditor: FC<StagesEditorProps> = ({ onChange, stages }) => {
  const setStage = (index: number, change: Partial<PlanStage>) =>
    onChange(stages.map((s, i) => (i === index ? { ...s, ...change } : s)))

  const setRamp = (index: number, change: Partial<StageRamp>) => {
    const ramp = stages[index].ramp
    if (ramp) setStage(index, { ramp: { ...ramp, ...change } })
  }

  const remove = (index: number) => {
    const next = stages.filter((_, i) => i !== index)
    // The last stage never waits
    next[next.length - 1] = { ...next[next.length - 1], waitDays: null }
    onChange(next)
  }

  const add = () => {
    const last = stages[stages.length - 1]
    onChange([
      ...stages.slice(0, -1),
      { ...last, waitDays: last.waitDays ?? 3 },
      { percentage: Math.min(100, stageEnd(last) + 20), waitDays: null },
    ])
  }

  const canAdd = stageEnd(stages[stages.length - 1]) < 100

  return (
    <ol className='gr-timeline list-unstyled m-0'>
      {stages.map((stage, index) => {
        const issue = stageIssue(stages, index)
        return (
          <li key={index} className='gr-timeline__item'>
            <div className='gr-timeline__rail' aria-hidden>
              <span
                className={cn('gr-timeline__dot rounded-full', {
                  'bg-surface-action': !issue,
                  'bg-surface-danger': !!issue,
                })}
              />
              <span className='gr-timeline__line' />
            </div>
            <div className='gr-col gap-1 pb-3'>
              <div className='gr-timeline__stage'>
                <BodyText weight='semibold' className='gr-timeline__label'>
                  Stage {index + 1}
                </BodyText>
                <RolloutSlider
                  layout='inline'
                  ticks={false}
                  aria-label={`Stage ${index + 1}: share of users`}
                  value={stage.percentage}
                  onChange={(percentage) => setStage(index, { percentage })}
                />
                <DropdownMenu aria-label={`Options for stage ${index + 1}`}>
                  <DropdownMenuItem
                    onSelect={() =>
                      setStage(index, {
                        ramp: stage.ramp
                          ? undefined
                          : {
                              everyDays: 1,
                              increaseBy: 10,
                              // End below the next stage, so the plan stays valid
                              upTo: Math.max(
                                stage.percentage + 1,
                                Math.min(
                                  stage.percentage + 30,
                                  (stages[index + 1]?.percentage ?? 110) - 10,
                                  100,
                                ),
                              ),
                            },
                      })
                    }
                  >
                    {stage.ramp
                      ? 'Jump straight to this share'
                      : 'Ramp up gradually'}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    destructive
                    disabled={stages.length === 1}
                    onSelect={() => remove(index)}
                  >
                    Remove stage
                  </DropdownMenuItem>
                </DropdownMenu>
              </div>

              {stage.ramp && (
                <div className='gr-timeline__sentence'>
                  <BodyText size='sm' muted inline>
                    then add
                  </BodyText>
                  <NumberInput
                    size='small'
                    min={1}
                    max={100}
                    suffix='%'
                    aria-label={`Stage ${index + 1}: increase by`}
                    value={stage.ramp.increaseBy}
                    onChange={(increaseBy) => setRamp(index, { increaseBy })}
                  />
                  <BodyText size='sm' muted inline>
                    every
                  </BodyText>
                  <NumberInput
                    size='small'
                    min={1}
                    aria-label={`Stage ${index + 1}: days between increases`}
                    value={stage.ramp.everyDays}
                    onChange={(everyDays) => setRamp(index, { everyDays })}
                  />
                  <BodyText size='sm' muted inline>
                    {stage.ramp.everyDays === 1 ? 'day' : 'days'} until
                  </BodyText>
                  <NumberInput
                    size='small'
                    min={1}
                    max={100}
                    suffix='%'
                    aria-label={`Stage ${index + 1}: ramp up to`}
                    value={stage.ramp.upTo}
                    onChange={(upTo) => setRamp(index, { upTo })}
                  />
                </div>
              )}

              {issue && <FieldError error={issue} />}

              {stage.waitDays !== null && (
                <div className='gr-timeline__sentence pt-2'>
                  <BodyText size='sm' muted inline>
                    then wait
                  </BodyText>
                  <NumberInput
                    size='small'
                    min={1}
                    aria-label={`Wait after stage ${index + 1}`}
                    value={stage.waitDays}
                    onChange={(waitDays) => setStage(index, { waitDays })}
                  />
                  <InlinePillToggle<WaitUnit>
                    size='small'
                    options={WAIT_UNITS}
                    value={stage.waitUnit ?? 'days'}
                    onChange={(waitUnit) => setStage(index, { waitUnit })}
                  />
                </div>
              )}
            </div>
          </li>
        )
      })}
      <li className='gr-timeline__item gr-timeline__item--add'>
        <div className='gr-timeline__rail' aria-hidden>
          <span className='gr-timeline__dot gr-timeline__dot--add rounded-full' />
        </div>
        <div>
          <Button theme='text' size='small' disabled={!canAdd} onClick={add}>
            Add stage
          </Button>
        </div>
      </li>
    </ol>
  )
}

export default StagesEditor
