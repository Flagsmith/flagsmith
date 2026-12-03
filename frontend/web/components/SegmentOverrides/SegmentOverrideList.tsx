import React, { FC, Fragment } from 'react'
import cloneDeep from 'lodash/cloneDeep'
import JSONReference from 'components/JSONReference'
import { FlagsmithValue } from 'common/types/responses'
import SegmentOverride, { SegmentOverrideProps } from './SegmentOverride'
import SortableSegmentOverride from './SortableSegmentOverride'
import { getSegmentId } from './getSegmentId'
import {
  SegmentOverride as SegmentOverrideType,
  SegmentOverrideVariation,
} from './types'

export type SegmentOverrideListProps = Omit<
  SegmentOverrideProps,
  | 'confirmRemove'
  | 'dragHandleRef'
  | 'index'
  | 'setValue'
  | 'setVariations'
  | 'toggle'
  | 'value'
> & {
  confirmRemove: (index: number) => void
  items: SegmentOverrideType[]
  setValue: (index: number, value: FlagsmithValue) => void
  setVariations: (index: number, variations: SegmentOverrideVariation[]) => void
  toggle: (index: number) => void
}

const SegmentOverrideList: FC<SegmentOverrideListProps> = ({
  confirmRemove,
  disabled,
  id,
  items,
  setValue,
  setVariations,
  toggle,
  ...rest
}) => {
  const canSort = !id && !disabled
  return (
    <div>
      {items.map((value, index) => {
        const segmentId = getSegmentId(value.segment)
        const sortId = `segment-${segmentId ?? index}`
        const rowProps: SegmentOverrideProps = {
          ...rest,
          confirmRemove: () => confirmRemove(index),
          disabled,
          id,
          index,
          setValue: (newValue) => {
            setValue(index, newValue)
          },
          setVariations: (i, override, mvOptions) => {
            const newValue = cloneDeep(mvOptions)
            newValue[i] = {
              ...newValue[i],
              percentage_allocation: override.default_percentage_allocation,
            }
            setVariations(index, newValue)
          },
          toggle: () => toggle(index),
          value,
        }
        return (
          <Fragment key={sortId}>
            {canSort ? (
              <SortableSegmentOverride {...rowProps} sortId={sortId} />
            ) : (
              <SegmentOverride {...rowProps} />
            )}
            <div className='text-start'>
              <JSONReference
                showNamesButton
                title={'Segment Override'}
                json={value}
              />
            </div>
          </Fragment>
        )
      })}
    </div>
  )
}

export default SegmentOverrideList
