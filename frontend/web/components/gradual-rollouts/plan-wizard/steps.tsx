import { FC, useState } from 'react'
import Chip from 'components/base/Chip'
import FieldLabel from 'components/base/forms/FieldLabel'
import Input from 'components/base/forms/Input'
import InputGroup from 'components/base/forms/InputGroup'
import Select from 'components/base/select/Select'
import { BodyText, HeadingText } from 'components/base/typography'
import {
  ACTION_LABELS,
  FEATURES,
  HEALTH_ACTIONS,
  PROVIDERS,
  SEVERITIES,
  SEVERITY_HINTS,
  SEVERITY_LABELS,
} from 'components/gradual-rollouts/fixtures'
import StageTable from 'components/gradual-rollouts/StageTable'
import StagesEditor from './StagesEditor'
import { HealthAction, RolloutPlan } from 'components/gradual-rollouts/types'
import 'components/gradual-rollouts/GradualRollouts.scss'

export type PlanDraft = Omit<
  RolloutPlan,
  | 'id'
  | 'author'
  | 'createdAt'
  | 'updatedAt'
  | 'isDraft'
  | 'features'
  | 'lastUsedAt'
> & { features: string[] }

type StepProps = {
  draft: PlanDraft
  onChange: (draft: PlanDraft) => void
}

type TextEvent = { target: { value: string } }

export const GeneralStep: FC<StepProps> = ({ draft, onChange }) => {
  const [tag, setTag] = useState('')
  const addTag = () => {
    const value = tag.trim()
    if (value && !draft.tags.includes(value)) {
      onChange({ ...draft, tags: [...draft.tags, value] })
    }
    setTag('')
  }
  return (
    <>
      <div className='gr-col gap-2 gr-field'>
        <FieldLabel htmlFor='plan-name'>Name</FieldLabel>
        <Input
          id='plan-name'
          className='w-100'
          inputClassName='w-100'
          value={draft.name}
          placeholder='For example, Gradual rollout 10%'
          onChange={(e: TextEvent) =>
            onChange({ ...draft, name: e.target.value })
          }
        />
      </div>
      <InputGroup
        className='gr-field'
        title='Description (optional)'
        textarea
        noMargin
        value={draft.description}
        placeholder='What this plan is for'
        onChange={(e: TextEvent) =>
          onChange({ ...draft, description: e.target.value })
        }
      />
      <div className='gr-col gap-2 gr-field'>
        <FieldLabel htmlFor='plan-environment'>Environment</FieldLabel>
        <Input
          id='plan-environment'
          className='w-100'
          inputClassName='w-100'
          value='Development'
          disabled
        />
        <BodyText size='xs' muted>
          Plans belong to one environment. Copy a plan to use it elsewhere.
        </BodyText>
      </div>
      <div className='gr-col gap-2 gr-field'>
        <FieldLabel>Feature flags (optional)</FieldLabel>
        <Select
          aria-label='Add a feature to this plan'
          searchable
          placeholder='Add features to this plan'
          options={FEATURES.filter((f) => !draft.features.includes(f)).map(
            (f) => ({
              label: f,
              value: f,
            }),
          )}
          value={null}
          onChange={(f) =>
            onChange({ ...draft, features: [...draft.features, f] })
          }
        />
        {draft.features.length > 0 && (
          <div className='d-flex flex-wrap gap-1'>
            {draft.features.map((f) => (
              <Chip
                key={f}
                size='sm'
                onRemove={() =>
                  onChange({
                    ...draft,
                    features: draft.features.filter((x) => x !== f),
                  })
                }
              >
                {f}
              </Chip>
            ))}
          </div>
        )}
        <BodyText size='xs' muted>
          You can also pick a feature each time you start a rollout.
        </BodyText>
      </div>
      <div className='gr-col gap-2 gr-field'>
        <FieldLabel htmlFor='plan-tag'>Tags</FieldLabel>
        <Input
          id='plan-tag'
          className='w-100'
          inputClassName='w-100'
          placeholder='Type a tag and press Enter'
          value={tag}
          onChange={(e: TextEvent) => setTag(e.target.value)}
          onKeyDown={(e: { key: string }) => e.key === 'Enter' && addTag()}
        />
        <div className='d-flex flex-wrap align-items-center gap-1'>
          {draft.tags.map((t) => (
            <Chip
              key={t}
              size='sm'
              variant='accent'
              onRemove={() =>
                onChange({ ...draft, tags: draft.tags.filter((x) => x !== t) })
              }
            >
              {t}
            </Chip>
          ))}
        </div>
      </div>
    </>
  )
}

export const StagesStep: FC<StepProps> = ({ draft, onChange }) => (
  <>
    <BodyText muted>
      Each stage shows the feature to more users. The rollout waits between
      stages so you can watch for problems.
    </BodyText>
    <div className='gr-stage'>
      <StagesEditor
        stages={draft.stages}
        onChange={(stages) => onChange({ ...draft, stages })}
      />
    </div>
  </>
)

export const HealthStep: FC<StepProps> = ({ draft, onChange }) => (
  <>
    <BodyText muted>
      Feature Health links your observability tools to this rollout. When a
      provider reports a problem, the rollout reacts on its own.
    </BodyText>
    <div className='gr-col gap-1 gr-field'>
      <FieldLabel>Provider</FieldLabel>
      <Select
        aria-label='Provider'
        clearable
        placeholder='No provider'
        options={PROVIDERS.map((p) => ({ label: p, value: p }))}
        value={draft.provider}
        onChange={(provider) => onChange({ ...draft, provider })}
      />
    </div>
    {draft.provider === 'Webhook' && (
      <div className='gr-col gap-2 gr-field'>
        <FieldLabel htmlFor='plan-webhook'>Webhook URL</FieldLabel>
        <Input
          id='plan-webhook'
          className='w-100'
          inputClassName='w-100'
          value='https://api.flagsmith.com/api/v1/feature-health/9f2c4e1a'
          readOnly
        />
        <BodyText size='xs' muted>
          Send health events to this URL from your monitoring tool.
        </BodyText>
      </div>
    )}
    {draft.provider && (
      <div className='gr-col gap-3'>
        <BodyText weight='semibold'>When the provider reports</BodyText>
        {SEVERITIES.map((severity) => (
          <div
            key={severity}
            className='gr-col flex-md-row align-items-md-center justify-content-between gap-2'
          >
            <div className='gr-col'>
              <BodyText size='sm' weight='semibold'>
                {SEVERITY_LABELS[severity]}
              </BodyText>
              <BodyText size='xs' muted>
                {SEVERITY_HINTS[severity]}
              </BodyText>
            </div>
            <Select<HealthAction>
              aria-label={`Action for ${SEVERITY_LABELS[severity]}`}
              options={HEALTH_ACTIONS.map((a) => ({
                label: ACTION_LABELS[a],
                value: a,
              }))}
              value={draft.rules[severity]}
              onChange={(action) =>
                onChange({
                  ...draft,
                  rules: { ...draft.rules, [severity]: action },
                })
              }
            />
          </div>
        ))}
      </div>
    )}
  </>
)

export const SummaryStep: FC<{ draft: PlanDraft; author: string }> = ({
  author,
  draft,
}) => (
  <>
    <div className='gr-col flex-md-row gap-3 justify-content-between'>
      <div className='gr-col gap-1'>
        <BodyText size='xs' muted>
          Plan name
        </BodyText>
        <BodyText weight='semibold'>{draft.name || 'Untitled plan'}</BodyText>
      </div>
      <div className='gr-col gap-1'>
        <BodyText size='xs' muted>
          Author
        </BodyText>
        <BodyText weight='semibold'>{author}</BodyText>
      </div>
    </div>
    {draft.features.length > 0 && (
      <div className='gr-col gap-1'>
        <BodyText size='xs' muted>
          Feature flags
        </BodyText>
        <div className='d-flex flex-wrap gap-1'>
          {draft.features.map((f) => (
            <Chip key={f} size='sm'>
              {f}
            </Chip>
          ))}
        </div>
      </div>
    )}
    <div className='gr-col gap-1'>
      {draft.tags.length > 0 && (
        <div className='d-flex flex-wrap gap-1 pt-1'>
          {draft.tags.map((t) => (
            <Chip key={t} size='sm' variant='accent'>
              {t}
            </Chip>
          ))}
        </div>
      )}
    </div>
    <div className='gr-col gap-2'>
      <HeadingText level={3} size='sm'>
        Stages
      </HeadingText>
      <StageTable stages={draft.stages} />
    </div>
    <div className='gr-col gap-2'>
      <HeadingText level={3} size='sm'>
        Health
      </HeadingText>
      {draft.provider ? (
        <>
          <BodyText size='sm' muted>
            Provider: {draft.provider}
          </BodyText>
          {SEVERITIES.map((s) => (
            <div key={s} className='d-flex gap-3'>
              <BodyText size='sm' muted className='w-25'>
                {SEVERITY_LABELS[s]}
              </BodyText>
              <BodyText size='sm'>{ACTION_LABELS[draft.rules[s]]}</BodyText>
            </div>
          ))}
        </>
      ) : (
        <BodyText size='sm' muted>
          No provider. The rollout won't react to health problems.
        </BodyText>
      )}
    </div>
  </>
)
