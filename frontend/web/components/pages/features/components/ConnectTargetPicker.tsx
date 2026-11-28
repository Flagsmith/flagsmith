import { FC, useMemo, useState } from 'react'
import Button from 'components/base/forms/Button'
import Input from 'components/base/forms/Input'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { ConnectCheck } from './dependencyDraft'

type ConnectTargetPickerProps = {
  features: FeatureEnvironmentDependencyState[]
  canConnect: (featureId: number) => ConnectCheck
  onPickExisting: (featureId: number) => void
  onCreateFeature: () => void
  onCancel: () => void
  canCreate: boolean
  clientX: number
  clientY: number
}

const ConnectTargetPicker: FC<ConnectTargetPickerProps> = ({
  canConnect,
  canCreate,
  clientX,
  clientY,
  features,
  onCancel,
  onCreateFeature,
  onPickExisting,
}) => {
  const [search, setSearch] = useState('')
  const matches = useMemo(() => {
    const query = search.trim().toLowerCase()
    return features
      .filter((feature) => feature.name.toLowerCase().includes(query))
      .map((feature) => ({ feature, check: canConnect(feature.id) }))
      .filter((row) => row.check.ok)
      .slice(0, 8)
  }, [canConnect, features, search])

  return (
    <div
      className='dependency-explorer-connect-picker border rounded bg-body shadow-sm p-2'
      style={{ left: clientX, top: clientY }}
      role='dialog'
      aria-label='Choose a prerequisite'
    >
      <div className='small fw-semibold mb-1'>Connect to</div>
      <p className='text-muted small mb-2'>
        Pick an existing flag for a draft relationship, or create a real flag
        first.
      </p>
      <Input
        value={search}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          setSearch(e.target.value)
        }
        placeholder='Search existing features…'
        aria-label='Search existing features'
        className='mb-2'
      />
      <ul className='list-unstyled mb-2'>
        {matches.map(({ feature }) => (
          <li key={feature.id}>
            <Button
              theme='text'
              size='small'
              className='w-100 text-start'
              onClick={() => onPickExisting(feature.id)}
            >
              {feature.name}
            </Button>
          </li>
        ))}
        {!matches.length && (
          <li className='small text-muted'>No eligible existing features.</li>
        )}
      </ul>
      <Button
        theme='primary'
        size='small'
        className='w-100 mb-1'
        disabled={!canCreate}
        onClick={onCreateFeature}
      >
        Create new feature
      </Button>
      <Button theme='text' size='small' className='w-100' onClick={onCancel}>
        Cancel
      </Button>
    </div>
  )
}

export default ConnectTargetPicker
