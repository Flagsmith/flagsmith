import { FC } from 'react'
import { MultivariateOption } from 'common/types/responses'
import ColorSwatch from 'components/ColorSwatch'
import { getDefaultVariantKey } from 'common/utils/multivariate'
import {
  CONTROL_COLOUR,
  getVariationColour,
} from 'components/experiments/rollout'
import './VariationTable.scss'

type VariationTableProps = {
  controlValue: string
  variations: MultivariateOption[]
}

const getVariationValue = (mv: MultivariateOption) => {
  if (mv.type === 'unicode') return mv.string_value
  if (mv.type === 'int') return String(mv.integer_value ?? '')
  if (mv.type === 'bool') return String(mv.boolean_value ?? '')
  return ''
}

const VariationTable: FC<VariationTableProps> = ({
  controlValue,
  variations,
}) => {
  return (
    <div className='variation-table border'>
      <div className='variation-table__head'>
        <span className='variation-table__th variation-table__th--name'>
          Name
        </span>
        <span className='variation-table__th variation-table__th--value'>
          Value
        </span>
      </div>

      <div className='variation-table__row border-top'>
        <div className='variation-table__cell variation-table__cell--name'>
          <ColorSwatch color={CONTROL_COLOUR} size='md' shape='circle' />
          <span className='variation-table__name-text'>Control</span>
          <span className='variation-table__control-tag'>control</span>
        </div>
        <div className='variation-table__cell variation-table__cell--value'>
          {controlValue ? (
            <span className='variation-table__value-badge' title={controlValue}>
              {controlValue}
            </span>
          ) : null}
        </div>
      </div>

      {variations.map((mv, index) => {
        const value = getVariationValue(mv)
        return (
          <div key={mv.id} className='variation-table__row border-top'>
            <div className='variation-table__cell variation-table__cell--name'>
              <ColorSwatch
                color={getVariationColour(index)}
                size='md'
                shape='circle'
              />
              <span className='variation-table__name-text'>
                {mv.key || getDefaultVariantKey(index)}
              </span>
            </div>
            <div className='variation-table__cell variation-table__cell--value'>
              {value ? (
                <span className='variation-table__value-badge' title={value}>
                  {value}
                </span>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default VariationTable
