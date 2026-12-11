import { FC, useState } from 'react'
import Constants from 'common/constants'
import { Tag } from 'common/types/responses'
import {
  useCreateTagMutation,
  useUpdateTagMutation,
} from 'common/services/useTag'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'
import Banner from 'components/base/Banner'
import { BodyText } from 'components/base/typography'
import Switch from 'components/Switch'
import { findTagByLabel } from 'components/tags/AddEditTags/utils/tagSearch'
import TagColours from './TagColours'
import TagFormHeader from './TagFormHeader'
import DeleteTag from './DeleteTag'

type TagFormProps = {
  projectId: number
  tags: Tag[]
  // Edits this tag; without it, creates one
  tag?: Tag
  initialLabel?: string
  onBack: () => void
  onSaved: (tag: Tag, created: boolean) => void
  onDeleted: (tag: Tag) => void
}

const TagForm: FC<TagFormProps> = ({
  initialLabel = '',
  onBack,
  onDeleted,
  onSaved,
  projectId,
  tag,
  tags,
}) => {
  const [label, setLabel] = useState(tag?.label ?? initialLabel)
  const [color, setColor] = useState(
    tag?.color ?? Constants.tagColors[tags.length % Constants.tagColors.length],
  )
  const [isPermanent, setIsPermanent] = useState(!!tag?.is_permanent)
  const [isDeleting, setIsDeleting] = useState(false)
  const [createTag, create] = useCreateTagMutation()
  const [updateTag, update] = useUpdateTagMutation()
  const isSaving = create.isLoading || update.isLoading
  const isTaken = !!findTagByLabel(tags, label, tag?.id)

  const save = async () => {
    if (!label.trim() || isTaken || isSaving) return
    const fields = {
      color,
      is_permanent: isPermanent,
      label: label.trim(),
    }
    const result = tag
      ? await updateTag({ projectId, tag: { ...tag, ...fields } })
      : await createTag({ projectId, tag: { ...fields, description: '' } })
    if ('data' in result && result.data) onSaved(result.data, !tag)
  }

  if (tag && isDeleting) {
    return (
      <DeleteTag
        projectId={projectId}
        tag={tag}
        onCancel={() => setIsDeleting(false)}
        onDeleted={onDeleted}
      />
    )
  }

  return (
    <form
      className='d-flex flex-column gap-3'
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <TagFormHeader title={tag ? 'Edit tag' : 'New tag'} onBack={onBack} />
      <InputGroup
        id='tag-label'
        title='Name'
        size='xSmall'
        className='mb-0'
        value={label}
        inputProps={{
          autoFocus: true,
          className: 'w-100',
          error: isTaken ? 'A tag with this name already exists' : undefined,
          name: 'tag-label',
        }}
        onChange={(e: { target: { value: string } }) =>
          setLabel(e.target.value)
        }
      />
      <TagColours value={color} onChange={setColor} />
      <label className='d-flex align-items-start gap-2 mb-0'>
        <Switch checked={isPermanent} onChange={setIsPermanent} />
        <span>
          <BodyText inline weight='semibold'>
            Permanent
          </BodyText>
          <BodyText size='sm' muted>
            Flags with this tag are never marked stale and can’t be deleted.
          </BodyText>
        </span>
      </label>
      {(create.isError || update.isError) && (
        <Banner type='error'>Couldn’t save the tag. Try again.</Banner>
      )}
      <div className='d-flex align-items-center gap-2'>
        {tag && (
          <Button theme='text' onClick={() => setIsDeleting(true)}>
            Delete
          </Button>
        )}
        <Button
          type='submit'
          className='ms-auto'
          disabled={!label.trim() || isTaken || isSaving}
        >
          Save Tag
        </Button>
      </div>
    </form>
  )
}

export default TagForm
