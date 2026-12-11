import { FC, useState } from 'react'
import classNames from 'classnames'
import { Tag } from 'common/types/responses'
import TagList from './TagList'
import TagForm from './TagForm'

type Step =
  | { name: 'list' }
  | { name: 'create'; label: string }
  | { name: 'edit'; tag: Tag }

type TagPickerProps = {
  asSheet: boolean
  projectId: number
  tags: Tag[] | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  selectedIds: number[]
  onToggle: (tag: Tag) => void
}

// The list, or the form for one tag, in the same panel
const TagPicker: FC<TagPickerProps> = ({
  asSheet,
  onToggle,
  projectId,
  selectedIds,
  tags,
  ...listProps
}) => {
  const [step, setStep] = useState<Step>({ name: 'list' })
  const toList = () => setStep({ name: 'list' })

  return (
    <div className={classNames('tag-picker', { 'tag-picker--sheet': asSheet })}>
      {step.name === 'list' ? (
        <TagList
          {...listProps}
          asSheet={asSheet}
          tags={tags}
          selectedIds={selectedIds}
          onToggle={onToggle}
          onEdit={(tag) => setStep({ name: 'edit', tag })}
          onCreate={(label) => setStep({ label, name: 'create' })}
        />
      ) : (
        <TagForm
          projectId={projectId}
          tags={tags ?? []}
          tag={step.name === 'edit' ? step.tag : undefined}
          initialLabel={step.name === 'create' ? step.label : undefined}
          onBack={toList}
          onSaved={(tag, created) => {
            // A new tag is one the user means to add
            if (created) onToggle(tag)
            toList()
          }}
          onDeleted={(tag) => {
            if (selectedIds.includes(tag.id)) onToggle(tag)
            toList()
          }}
        />
      )}
    </div>
  )
}

export default TagPicker
