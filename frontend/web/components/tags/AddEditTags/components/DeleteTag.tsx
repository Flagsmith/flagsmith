import { FC } from 'react'
import { Tag } from 'common/types/responses'
import { useDeleteTagMutation } from 'common/services/useTag'
import Button from 'components/base/forms/Button'
import Banner from 'components/base/Banner'
import { BodyText } from 'components/base/typography'
import TagUsage from 'components/TagUsage'
import TagFormHeader from './TagFormHeader'

type DeleteTagProps = {
  projectId: number
  tag: Tag
  onCancel: () => void
  onDeleted: (tag: Tag) => void
}

// Asked here, as a modal would open over the panel and close it
const DeleteTag: FC<DeleteTagProps> = ({
  onCancel,
  onDeleted,
  projectId,
  tag,
}) => {
  const [deleteTag, { isError, isLoading }] = useDeleteTagMutation()
  const confirm = async () => {
    const result = await deleteTag({ id: tag.id, projectId })
    if (!('error' in result)) onDeleted(tag)
  }
  return (
    <div className='d-flex flex-column gap-3'>
      <TagFormHeader title='Delete tag' onBack={onCancel} />
      <BodyText>
        Delete “{tag.label}”? It’s removed from every flag, and this can’t be
        undone.
      </BodyText>
      <TagUsage projectId={`${projectId}`} tag={`${tag.id}`} />
      {isError && (
        <Banner type='error'>Couldn’t delete the tag. Try again.</Banner>
      )}
      <div className='d-flex justify-content-end gap-2'>
        <Button theme='secondary' onClick={onCancel}>
          Cancel
        </Button>
        <Button theme='danger' disabled={isLoading} onClick={confirm}>
          Delete
        </Button>
      </div>
    </div>
  )
}

export default DeleteTag
