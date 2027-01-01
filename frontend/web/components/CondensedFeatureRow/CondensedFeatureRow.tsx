import classNames from 'classnames'
import Switch from 'components/Switch'
import { FeatureListProviderData, ProjectFlag } from 'common/types/responses'
import FeatureValue from 'components/feature-summary/FeatureValue'
import SegmentOverridesIcon from 'components/icons/SegmentOverridesIcon'
import IdentityOverridesIcon from 'components/icons/IdentityOverridesIcon'
import Constants from 'common/constants'
import Row from 'components/base/grid/Row'
import Flex from 'components/base/grid/Flex'
import BareButton from 'components/base/forms/BareButton'
import './CondensedFeatureRow.scss'

interface CondensedFeatureRowProps {
  disableControls?: boolean
  readOnly: boolean
  projectFlag: ProjectFlag
  environmentFlags: FeatureListProviderData['environmentFlags']
  permission?: boolean
  editFeature: (tab?: string) => void
  environmentName?: string
  onChange: () => void
  style?: React.CSSProperties
  className?: string
  isCompact?: boolean
  fadeEnabled?: boolean
  fadeValue?: boolean
  hasUnhealthyEvents?: boolean
  index: number
}

const CondensedFeatureRow: React.FC<CondensedFeatureRowProps> = ({
  className,
  disableControls,
  editFeature,
  environmentFlags,
  environmentName,
  fadeEnabled,
  fadeValue,
  hasUnhealthyEvents,
  index,
  isCompact,
  onChange,
  permission,
  projectFlag,
  readOnly,
  style,
}) => {
  const { id } = projectFlag
  const showPlusIndicator =
    projectFlag?.is_num_identity_overrides_complete === false

  const where = environmentName ? ` in ${environmentName}` : ''

  return (
    <Flex
      style={{ ...style }}
      className={classNames(
        'condensed-feature-row flex-row',
        { 'fs-small': isCompact },
        className,
      )}
    >
      <BareButton
        aria-label={`${permission ? 'Edit' : 'View'} ${
          projectFlag.name
        }${where}`}
        className='condensed-feature-row__edit'
        disabled={disableControls || readOnly}
        onClick={() =>
          editFeature(
            hasUnhealthyEvents
              ? Constants.featurePanelTabs.FEATURE_HEALTH
              : undefined,
          )
        }
      />
      <div
        className={classNames(
          'condensed-feature-row__toggle table-column position-relative',
          { faded: fadeEnabled },
        )}
      >
        <Row>
          <Switch
            aria-label={`Enable ${projectFlag.name}${where}`}
            disabled={!permission || readOnly}
            data-test={`feature-switch-${index}${
              environmentFlags?.[id]?.enabled ? '-on' : '-off'
            }`}
            checked={environmentFlags?.[id]?.enabled}
            onChange={onChange}
          />
        </Row>
      </div>
      <Flex className='table-column'>
        <Row>
          <span className='d-flex position-relative'>
            <SegmentOverridesIcon
              onClick={() =>
                editFeature(Constants.featurePanelTabs.SEGMENT_OVERRIDES)
              }
              count={projectFlag.num_segment_overrides}
            />
            <IdentityOverridesIcon
              onClick={() =>
                editFeature(Constants.featurePanelTabs.IDENTITY_OVERRIDES)
              }
              count={projectFlag.num_identity_overrides}
              showPlusIndicator={showPlusIndicator}
            />
          </span>
          <div
            // Faded content paints above the edit button, so clicks pass through
            className={classNames('flex-1 overflow-hidden pe-none', {
              faded: fadeValue,
            })}
          >
            <FeatureValue
              value={environmentFlags?.[id]?.feature_state_value ?? null}
              data-test={`feature-value-${index}`}
            />
          </div>
        </Row>
      </Flex>
    </Flex>
  )
}

export default CondensedFeatureRow
