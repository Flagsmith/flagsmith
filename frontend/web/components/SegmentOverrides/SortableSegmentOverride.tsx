import React, { FC } from 'react'
import { useSortable } from '@dnd-kit/react/sortable'
import { RestrictToVerticalAxis } from '@dnd-kit/abstract/modifiers'
import SegmentOverride, { SegmentOverrideProps } from './SegmentOverride'

type SortableSegmentOverrideProps = Omit<
  SegmentOverrideProps,
  'dragHandleRef'
> & {
  sortId: string
}

const SortableSegmentOverride: FC<SortableSegmentOverrideProps> = ({
  sortId,
  ...props
}) => {
  const { handleRef, ref } = useSortable({
    disabled: !!props.value?.is_system_segment,
    id: sortId,
    index: props.index,
    modifiers: [RestrictToVerticalAxis],
  })

  return (
    <div ref={ref}>
      <SegmentOverride {...props} dragHandleRef={handleRef} />
    </div>
  )
}

export default SortableSegmentOverride
