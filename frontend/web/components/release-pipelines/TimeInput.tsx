import React, { useEffect, useState } from 'react'

import Utils from 'common/utils/utils'
import { TIME_UNIT_OPTIONS, TimeUnit } from './constants'
import moment from 'moment'
import InputGroup from 'components/base/forms/InputGroup'
import InlinePillToggle from 'components/base/forms/InlinePillToggle'

type TimeUnitType = (typeof TimeUnit)[keyof typeof TimeUnit]

interface TimeIntervalInputProps {
  interval?: string
  title?: string
  onIntervalChange: (interval: string) => void
  className?: string
}

const TimeIntervalInput: React.FC<TimeIntervalInputProps> = ({
  className,
  interval,
  onIntervalChange,
  title,
}) => {
  const existingWaitForTime = Utils.getExistingWaitForTime(interval)

  // These are not fetched directly from stageData because
  // it gives more flexibility to the user to set 24h or 1 day
  const [amountOfTime, setAmountOfTime] = useState(
    existingWaitForTime?.amountOfTime || 1,
  )
  const [selectedTimeUnit, setSelectedTimeUnit] = useState<TimeUnitType>(
    existingWaitForTime?.timeUnit || TimeUnit.DAY,
  )

  function formatDurationToHHMMSS(duration: moment.Duration) {
    const totalSeconds = duration.asSeconds()

    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = Math.floor(totalSeconds % 60)

    return `${hours}:${String(minutes).padStart(2, '0')}:${String(
      seconds,
    ).padStart(2, '0')}`
  }

  const handleChange = (time: number, unit: TimeUnitType) => {
    setAmountOfTime(time)
    setSelectedTimeUnit(unit)

    const duration = moment.duration(time, unit)
    const formatted = formatDurationToHHMMSS(duration)

    onIntervalChange(formatted)
  }

  useEffect(() => {
    if (!interval) {
      const time = 1
      const unit = TimeUnit.DAY

      return handleChange(time, unit)
    }
  }, [interval])

  return (
    // The toggle sits under the input: the stage cards are too narrow for both
    <div className={`${className} d-grid gap-2`}>
      <InputGroup
        title={title}
        value={`${amountOfTime}`}
        inputProps={{
          error: !amountOfTime,
          name: 'amount-of-time',
        }}
        inputClassName='input'
        name='amount-of-time'
        isValid={amountOfTime >= 1}
        min={1}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          const value = Utils.safeParseEventValue(e)
          handleChange(Number(value), selectedTimeUnit)
        }}
        type='number'
        placeholder='Amount of time'
        className='mb-0'
      />

      <div>
        <InlinePillToggle
          aria-label='Time unit'
          options={TIME_UNIT_OPTIONS}
          value={selectedTimeUnit}
          onChange={(unit) => handleChange(amountOfTime, unit)}
        />
      </div>
    </div>
  )
}

export default TimeIntervalInput
