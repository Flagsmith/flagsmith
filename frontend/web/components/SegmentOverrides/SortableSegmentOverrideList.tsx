import React, { FC } from 'react'
import { DragDropProvider } from '@dnd-kit/react'
import { isSortable } from '@dnd-kit/react/sortable'
import { canMoveSegmentOverride } from 'common/utils/segmentOverridePriorities'
import SegmentOverrideList, {
  SegmentOverrideListProps,
} from './SegmentOverrideList'

type DragDropProviderProps = React.ComponentProps<typeof DragDropProvider>
type DragOverHandler = NonNullable<DragDropProviderProps['onDragOver']>
type DragEndHandler = NonNullable<DragDropProviderProps['onDragEnd']>

const SortableSegmentOverrideList: FC<SegmentOverrideListProps> = ({
  items,
  onSortEnd,
  ...rest
}) => {
  // Overrides can't move past system segment overrides, so stop sorting
  // before it would.
  const handleDragOver: DragOverHandler = (event) => {
    const { source, target } = event.operation
    if (
      isSortable(source) &&
      isSortable(target) &&
      !canMoveSegmentOverride(items, source.initialIndex, target.index)
    ) {
      event.preventDefault()
    }
  }

  const handleDragEnd: DragEndHandler = (event) => {
    if (event.canceled) return
    const { source } = event.operation
    if (isSortable(source)) {
      const { index, initialIndex } = source
      if (initialIndex !== index) {
        onSortEnd({ newIndex: index, oldIndex: initialIndex })
      }
    }
  }

  return (
    <DragDropProvider onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
      <SegmentOverrideList items={items} onSortEnd={onSortEnd} {...rest} />
    </DragDropProvider>
  )
}

export default SortableSegmentOverrideList
