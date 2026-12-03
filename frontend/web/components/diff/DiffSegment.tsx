import { getSegmentDiff } from './diff-utils'
import React, { FC, useMemo, useState } from 'react'
import { Segment } from 'common/types/responses'
import DiffString from './DiffString'
import Tabs from 'components/navigation/TabMenu/Tabs'
import TabItem from 'components/navigation/TabMenu/TabItem'

type DiffSegmentType = {
  oldSegment: Segment
  newSegment: Segment
}

const modes = {
  'Diff': 0,
  'New Value': 1,
  'Old Value': 2,
}
const DiffSegment: FC<DiffSegmentType> = ({ newSegment, oldSegment }) => {
  const [mode, setMode] = useState(0)
  // Diff compares old with new; the other modes show one side against itself.
  const a = mode === modes['New Value'] ? newSegment : oldSegment
  const b = mode === modes['Old Value'] ? oldSegment : newSegment

  const diff = useMemo(() => {
    return getSegmentDiff(a, b)
  }, [a, b])
  return (
    <div>
      <Tabs onChange={setMode} className='mb-2' theme='pill' value={mode}>
        {Object.keys(modes).map((key) => (
          <TabItem key={key} tabLabel={key} />
        ))}
      </Tabs>
      <div className='d-flex flex-column ml-0 me-0 gap-3'>
        <div className='d-flex flex-column ml-0 me-0 gap-1'>
          <label>Name</label>
          <DiffString oldValue={a.name} newValue={b.name} />
        </div>
        {(!!a.description || !!b.description) && (
          <div className='d-flex flex-column ml-0 me-0 gap-1'>
            <label>Description</label>
            <DiffString oldValue={a.description} newValue={b.description} />
          </div>
        )}
        <div className='d-flex ml-0 me-0 flex-column'>
          <label className='mb-0'>Rules</label>
          <DiffString oldValue={diff.oldString} newValue={diff.newString} />
        </div>
      </div>
    </div>
  )
}
export default DiffSegment
