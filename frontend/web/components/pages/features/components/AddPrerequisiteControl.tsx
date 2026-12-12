import { FC, useMemo, useState } from 'react'
import Button from 'components/base/forms/Button'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { ConnectCheck } from './dependencyDraft'
import { configuredLabel } from './dependencyExplorerUtils'

type AddPrerequisiteControlProps = {
  featureId: number
  featureName: string
  features: FeatureEnvironmentDependencyState[]
  canConnect: (featureId: number, prerequisiteId: number) => ConnectCheck
  onAdd: (prerequisiteId: number) => void
}

// The accessible way to draft a relationship: pick the prerequisite from every
// feature in the environment. Ineligible ones stay listed with the reason, so
// the one-layer rule explains itself rather than options vanishing.
const AddPrerequisiteControl: FC<AddPrerequisiteControlProps> = ({
  canConnect,
  featureId,
  featureName,
  features,
  onAdd,
}) => {
  const [prerequisiteId, setPrerequisiteId] = useState('')
  const options = useMemo(
    () =>
      features
        .filter((feature) => feature.id !== featureId)
        .map((feature) => ({
          check: canConnect(featureId, feature.id),
          feature,
        }))
        .sort((a, b) => a.feature.name.localeCompare(b.feature.name)),
    [features, featureId, canConnect],
  )
  const selected = options.find(
    (option) => String(option.feature.id) === prerequisiteId,
  )
  const selectId = `add-prerequisite-${featureId}`

  return (
    <div className='mt-3'>
      <label htmlFor={selectId} className='small fw-semibold mb-1'>
        Add a prerequisite that {featureName} requires
      </label>
      <div className='d-flex flex-wrap gap-2'>
        <select
          id={selectId}
          className='form-select'
          style={{ maxWidth: 360 }}
          value={prerequisiteId}
          onChange={(e) => setPrerequisiteId(e.target.value)}
        >
          <option value=''>Choose a feature…</option>
          {options.map(({ check, feature }) => (
            <option
              key={feature.id}
              value={feature.id}
              disabled={!check.ok}
              title={check.ok ? undefined : check.message}
            >
              {feature.name} ({configuredLabel(feature.configured_enabled)})
              {check.ok ? '' : ` – ${check.message}`}
            </option>
          ))}
        </select>
        <Button
          theme='outline'
          size='small'
          disabled={!selected?.check.ok}
          onClick={() => {
            if (!selected) return
            onAdd(selected.feature.id)
            setPrerequisiteId('')
          }}
        >
          Add to draft
        </Button>
      </div>
      {!!options.length && options.every(({ check }) => !check.ok) && (
        <p className='text-muted small mb-0 mt-1'>
          {(options[0].check as Extract<ConnectCheck, { ok: false }>).message}
        </p>
      )}
    </div>
  )
}

export default AddPrerequisiteControl
