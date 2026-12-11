import { FC } from 'react'
import { useHasPermission } from 'common/providers/Permission'
import Utils from 'common/utils/utils'
import Constants from 'common/constants'
import { useGetTagsQuery } from 'common/services/useTag'
import { Tag } from 'common/types/responses'
import { ProjectPermission } from 'common/types/permissions.types'
import Button from 'components/base/forms/Button'
import Popover from 'components/base/Popover'
import TagValues from 'components/tags/TagValues'
import TagPicker from './components/TagPicker'
import './AddEditTags.scss'

type AddEditTagsProps = {
  value?: number[]
  readOnly?: boolean
  onChange: (value: number[]) => void
  projectId: string
}

const AddEditTags: FC<AddEditTagsProps> = ({
  onChange,
  projectId,
  readOnly,
  value = [],
}) => {
  const project = Number(projectId)
  const { data, isError, isLoading, refetch } = useGetTagsQuery({
    projectId: project,
  })
  const { permission: canManageTags } = useHasPermission({
    id: projectId,
    level: 'project',
    permission: ProjectPermission.MANAGE_TAGS,
  })
  const unhealthyTagId = data?.find((tag) => tag.type === 'UNHEALTHY')?.id
  // Feature health sets the unhealthy tag; nobody picks it
  const tags = data?.filter((tag) => tag.type !== 'UNHEALTHY')

  const toggle = (tag: Tag) =>
    onChange(
      value.includes(tag.id)
        ? value.filter((id) => id !== tag.id)
        : [...value, tag.id],
    )

  return (
    // The button comes first, so the chips added after it don't move the panel
    <Row className='inline-tags mt-2 gap-2'>
      {!readOnly && (
        <Popover
          aria-label='Tags'
          className='tag-picker__panel'
          renderTrigger={(props) =>
            Utils.renderWithPermission(
              canManageTags,
              Constants.projectPermissions(ProjectPermission.MANAGE_TAGS),
              <Button
                {...props}
                disabled={!canManageTags}
                size='xxSmall'
                theme='outline'
              >
                Add Tag
              </Button>,
            )
          }
        >
          {(_close, asSheet) => (
            <TagPicker
              asSheet={asSheet}
              projectId={project}
              tags={tags}
              isLoading={isLoading}
              isError={isError}
              onRetry={refetch}
              selectedIds={value}
              onToggle={toggle}
            />
          )}
        </Popover>
      )}
      <TagValues
        hideNames={false}
        hideTags={unhealthyTagId ? [unhealthyTagId] : undefined}
        projectId={projectId}
        value={value}
      />
    </Row>
  )
}

export default AddEditTags
