import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import { FC } from 'react'
import SegmentsIcon from 'components/icons/SegmentsIcon'
import FeatureValue from 'components/feature-summary/FeatureValue'
import { FlagsmithValue } from 'common/types/responses'

type SegmentOverrideDescriptionType = {
  showEnabledOverride: boolean
  showValueOverride: boolean
  controlEnabled: boolean
  controlValue: FlagsmithValue
  level: 'segment' | 'identity'
}

const SegmentOverrideDescription: FC<SegmentOverrideDescriptionType> = ({
  controlEnabled,
  controlValue,
  level,
  showEnabledOverride,
  showValueOverride,
}) => {
  // If neither enabled nor value override is shown, show a generic message
  if (!showEnabledOverride && !showValueOverride) {
    return (
      <span className='d-flex list-item-subtitle text-action align-items-center'>
        <SegmentsIcon className='me-1' width={16} fill='#6837fc' />
        {`This feature is being overridden by ${
          level === 'segment' ? 'this segment' : 'a segment'
        }${level === 'identity' ? ' for this user' : ''}`}
      </span>
    )
  }

  return (
    <>
      {showEnabledOverride && (
        <div className='list-item-subtitle'>
          <Row>
            <Flex>
              <span className='list-item-subtitle d-flex text-action align-items-center'>
                <SegmentsIcon className='me-1' width={16} fill='#6837fc' />
                {`This feature is being overridden by ${
                  level === 'segment' ? 'this segment' : 'a segment'
                } and would normally be`}
                <div className='ph-1 ml-1 mr-1 fw-semibold'>
                  {controlEnabled ? 'on' : 'off'}
                </div>
                {level === 'identity' ? ' for this user' : ''}
              </span>
            </Flex>
          </Row>
        </div>
      )}
      {showValueOverride && (
        <span className='d-flex list-item-subtitle text-action align-items-center'>
          <SegmentsIcon className='me-1' width={16} fill='#6837fc' />
          {`This feature is being overridden by ${
            level === 'segment' ? 'this segment' : 'a segment'
          } and would normally be`}
          <FeatureValue className='ml-1 chip--xs' value={`${controlValue}`} />
          {level === 'identity' ? ' for this user' : ''}
        </span>
      )}
    </>
  )
}

export default SegmentOverrideDescription
