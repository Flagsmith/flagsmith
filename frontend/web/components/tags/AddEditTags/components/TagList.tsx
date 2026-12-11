import { FC, useState } from 'react'
import { Tag } from 'common/types/responses'
import Input from 'components/base/forms/Input'
import BareButton from 'components/base/forms/BareButton'
import { BodyText } from 'components/base/typography'
import { useListRows } from 'components/base/List'
import { enterList } from 'components/base/List/listFocus'
import EmptyState from 'components/EmptyState'
import Skeleton from 'components/Skeleton'
import Icon from 'components/icons/Icon'
import {
  findTagByLabel,
  matchTags,
} from 'components/tags/AddEditTags/utils/tagSearch'
import TagOptions from './TagOptions'

type TagListProps = {
  asSheet: boolean
  tags: Tag[] | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  selectedIds: number[]
  onToggle: (tag: Tag) => void
  onEdit: (tag: Tag) => void
  // Opens the form, with the search as the name
  onCreate: (label: string) => void
}

const SKELETON_WIDTHS = [120, 160, 100]

const TagList: FC<TagListProps> = ({
  asSheet,
  isError,
  isLoading,
  onCreate,
  onEdit,
  onRetry,
  onToggle,
  selectedIds,
  tags,
}) => {
  const rows = useListRows()
  const [search, setSearch] = useState('')
  const label = search.trim()
  const matches = matchTags(tags ?? [], search)
  const canCreate = !!label && !findTagByLabel(tags ?? [], label)

  const renderContent = () => {
    if (isLoading) {
      return (
        <>
          <span role='status' className='visually-hidden'>
            Loading tags
          </span>
          {SKELETON_WIDTHS.map((width) => (
            <div key={width} className='px-3 py-2'>
              <Skeleton width={width} height={12} className='my-1' />
            </div>
          ))}
        </>
      )
    }
    if (isError) {
      return (
        <EmptyState
          status='error'
          title='Couldn’t load tags'
          description='Check your connection and try again.'
          onRetry={onRetry}
        />
      )
    }
    if (!matches.length) {
      return (
        <BodyText muted className='px-3 py-2'>
          {label ? `No tags match “${label}”` : 'No tags yet'}
        </BodyText>
      )
    }
    return (
      <TagOptions
        asSheet={asSheet}
        tags={matches}
        selectedIds={selectedIds}
        onToggle={onToggle}
        onEdit={onEdit}
        rows={rows}
      />
    )
  }

  return (
    <div className='tag-list d-flex gap-1'>
      <Input
        search
        autoFocus
        value={search}
        onChange={(e: { target: { value: string } }) =>
          setSearch(e.target.value)
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' && canCreate) onCreate(label)
          else enterList(e, rows)
        }}
        size={asSheet ? 'small' : 'xSmall'}
        underline={!asSheet}
        placeholder='Search tags'
        aria-label='Search tags'
      />
      <div className='tag-list__rows overflow-y-auto'>{renderContent()}</div>
      <BareButton
        className='d-flex align-items-center gap-2 w-100 px-3 pt-2 pb-1 border-top text-action'
        onClick={() => onCreate(canCreate ? label : '')}
      >
        <Icon name='plus' width={16} />
        <BodyText inline weight='semibold' className='text-truncate'>
          {canCreate ? `Create “${label}”` : 'New tag'}
        </BodyText>
      </BareButton>
    </div>
  )
}

export default TagList
