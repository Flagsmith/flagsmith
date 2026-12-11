import { FC, useId } from 'react'
import { Tag } from 'common/types/responses'
import Utils from 'common/utils/utils'
import BareButton from 'components/base/forms/BareButton'
import IconButton from 'components/base/IconButton'
import List, {
  ListItem,
  ListRows,
  listItemClassName,
  useListRow,
} from 'components/base/List'
import ColorSwatch from 'components/ColorSwatch'
import Icon from 'components/icons/Icon'
import { tagIcon } from 'components/tags/AddEditTags/utils/tagIcon'

type TagOptionProps = {
  id: string
  asSheet: boolean
  tag: Tag
  checked: boolean
  onToggle: (tag: Tag) => void
  onEdit: (tag: Tag) => void
}

// A checkbox, with its edit button beside it rather than inside
const TagOption: FC<TagOptionProps> = ({
  asSheet,
  checked,
  id,
  onEdit,
  onToggle,
  tag,
}) => {
  const rowRef = useListRow()
  const locked = Utils.tagDisabled(tag)
  const icon = tagIcon(tag)
  return (
    <div className='d-flex align-items-center gap-1'>
      <BareButton
        ref={rowRef}
        role='checkbox'
        aria-checked={checked}
        // Still focusable, so its description says why
        aria-disabled={locked || undefined}
        className={`${listItemClassName()} overflow-hidden`}
        title={tag.label}
        onClick={locked ? undefined : () => onToggle(tag)}
      >
        <ListItem
          id={id}
          selected={checked}
          description={locked ? 'Available on the Enterprise plan' : undefined}
        >
          <ColorSwatch
            color={tag.color}
            shape='circle'
            className='tag-option__dot'
          />
          <span className='text-truncate'>{tag.label}</span>
          {icon && <Icon name={icon} aria-hidden />}
        </ListItem>
      </BareButton>
      {/* System tags can't be edited, but keep the slot so rows line up */}
      <IconButton
        variant='ghost'
        size={asSheet ? 'medium' : 'small'}
        aria-label={`Edit ${tag.label}`}
        className={tag.is_system_tag ? 'invisible' : undefined}
        onClick={() => onEdit(tag)}
      >
        <Icon name='edit' width={16} />
      </IconButton>
    </div>
  )
}

type TagOptionsProps = {
  asSheet: boolean
  tags: Tag[]
  selectedIds: number[]
  onToggle: (tag: Tag) => void
  onEdit: (tag: Tag) => void
  // Shared with the search field, which moves focus into the list
  rows: ListRows
}

const TagOptions: FC<TagOptionsProps> = ({
  asSheet,
  onEdit,
  onToggle,
  rows,
  selectedIds,
  tags,
}) => {
  const id = useId()
  return (
    <List asSheet={asSheet} role='group' aria-label='Tags' rows={rows}>
      {tags.map((tag) => (
        <TagOption
          key={tag.id}
          id={`${id}-${tag.id}`}
          asSheet={asSheet}
          tag={tag}
          checked={selectedIds.includes(tag.id)}
          onToggle={onToggle}
          onEdit={onEdit}
        />
      ))}
    </List>
  )
}

export default TagOptions
