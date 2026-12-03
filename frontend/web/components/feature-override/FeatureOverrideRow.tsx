import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import { openModal } from 'components/modals/base/Modal'
import classNames from 'classnames'
import IconButton from 'components/base/IconButton'
import React, {
  FC,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { FeatureState, ProjectFlag } from 'common/types/responses'

import FeatureName from 'components/feature-summary/FeatureName'
import FeatureValue from 'components/feature-summary/FeatureValue'
import IdentityOverrideDescription from './IdentityOverrideDescription'
import MultivariateOverrideDescription from './MultivariateOverrideDescription'
import SegmentOverrideDescription from './SegmentOverrideDescription'
import Switch from 'components/Switch'
import TagValues from 'components/tags/TagValues'
import Tooltip from 'components/Tooltip'
import Utils from 'common/utils/utils'
import featureValuesEqual from 'common/featureValuesEqual'
import { getViewMode } from 'common/useViewMode'
import { useHasPermission } from 'common/providers/Permission'
import API from 'project/api'
import Constants from 'common/constants'
import Icon from 'components/icons/Icon'
import CreateFlagModal from 'components/modals/create-feature'
import IdentityOverrideModal from 'components/modals/create-feature/IdentityOverrideModal'
import { useHistory } from 'react-router-dom'
import ConfirmToggleFeature from 'components/modals/ConfirmToggleFeature'
import CenteredModal from 'components/base/CenteredModal'
import FeatureOverrideCTA from './FeatureOverrideCTA'
import { useIdentityOverrideActions } from './useIdentityOverrideActions'

const COLUMN_WIDTHS = [200, 60, 78]

type FeatureOverrideRowProps = {
  shouldPreselect?: boolean
  level: 'identity' | 'segment'
  dataTest: string
  environmentId: string
  identity?: string
  identifier?: string
  identityName?: string
  valueDataTest?: string
  toggleDataTest?: string
  projectFlag: ProjectFlag
  environmentFeatureState: FeatureState
  overrideFeatureState?: FeatureState | null
  highlightSegmentId?: number
}

const FeatureOverrideRow: FC<FeatureOverrideRowProps> = ({
  dataTest,
  environmentFeatureState,
  environmentId,
  highlightSegmentId,
  identifier,
  identity,
  identityName,
  level,
  overrideFeatureState,
  projectFlag,
  shouldPreselect,
  toggleDataTest,
  valueDataTest,
}) => {
  const hasUserOverride =
    !!overrideFeatureState?.identity || !!overrideFeatureState?.identity_uuid
  const hasPreselected = useRef(false)
  const viewMode = getViewMode()
  const isCompact = viewMode === 'compact'
  const history = useHistory()
  const { toggle } = useIdentityOverrideActions(environmentId)

  const { description, id: featureId, name, project: projectId } = projectFlag
  const flagEnabled = environmentFeatureState.enabled
  const flagValue = environmentFeatureState.feature_state_value
  const actualEnabled = overrideFeatureState?.enabled ?? flagEnabled
  const actualValue = overrideFeatureState?.feature_state_value ?? flagValue

  const [isToggleConfirmOpen, setIsToggleConfirmOpen] = useState(false)
  const onToggle = () => {
    if (level === 'segment' || !identity) {
      onClick()
      return
    }
    setIsToggleConfirmOpen(true)
  }
  const closeToggleConfirm = () => setIsToggleConfirmOpen(false)

  const onClick = useCallback(() => {
    if (
      !projectFlag ||
      !environmentId ||
      !environmentFeatureState ||
      !overrideFeatureState
    )
      return
    const tab = level === 'segment' ? 'segment-overrides' : 'value'
    const params = Utils.fromParam()
    const newParams = Utils.toParam({
      ...params,
      flag: projectFlag.name,
      tab,
    })
    history.replace(`${document.location.pathname}?${newParams}`)
    API.trackEvent(Constants.events.VIEW_USER_FEATURE)
    openModal(
      <span>
        <Row>
          Edit User Feature:{' '}
          <span className='standard-case'>{projectFlag.name}</span>
          <IconButton
            variant='ghost'
            size='small'
            aria-label='Copy feature name'
            onClick={() => {
              Utils.copyToClipboard(projectFlag.name)
            }}
            className='ms-2'
          >
            <Icon width={16} name='copy' />
          </IconButton>
        </Row>
      </span>,
      identity ? (
        <IdentityOverrideModal
          environmentId={environmentId}
          projectId={projectId}
          identityId={identity}
          identityName={identityName ?? identity}
          projectFlag={projectFlag}
          environmentState={environmentFeatureState}
          featureState={overrideFeatureState}
        />
      ) : (
        <CreateFlagModal
          history={history}
          environmentId={environmentId}
          projectId={projectId}
          projectFlag={projectFlag}
          environmentFlag={environmentFeatureState}
          highlightSegmentId={highlightSegmentId}
        />
      ),
      'side-modal create-feature-modal overflow-y-auto',
      () => {
        const params = Utils.fromParam()
        const newParams = Utils.toParam({
          ...params,
          flag: undefined,
        })
        history.replace(`${document.location.pathname}?${newParams}`)
      },
    )
  }, [
    projectFlag,
    environmentId,
    environmentFeatureState,
    overrideFeatureState,
    level,
    history,
    identity,
    identityName,
    projectId,
    highlightSegmentId,
  ])

  useEffect(() => {
    if (shouldPreselect && !hasPreselected.current) {
      hasPreselected.current = true
      onClick()
    }
  }, [shouldPreselect, onClick])

  const hasSegmentOverride =
    level === 'segment' && !!overrideFeatureState?.feature_segment

  const { hasAnyOverride, hasEnabledDiff, hasValueDiff } = useMemo(() => {
    const enabledDiff = overrideFeatureState
      ? actualEnabled !== flagEnabled
      : false
    const valueDiff = overrideFeatureState
      ? !featureValuesEqual(actualValue, flagValue)
      : false
    return {
      hasAnyOverride:
        enabledDiff || valueDiff || hasUserOverride || hasSegmentOverride,
      hasEnabledDiff: enabledDiff,
      hasValueDiff: valueDiff,
    }
  }, [
    overrideFeatureState,
    actualEnabled,
    actualValue,
    flagEnabled,
    flagValue,
    hasUserOverride,
    hasSegmentOverride,
  ])

  const { permission, permissionDescription } =
    Utils.getOverridePermission(level)
  const { permission: editPermission } = useHasPermission({
    id: environmentId,
    level: 'environment',
    permission,
    tags: projectFlag.tags,
  })

  const showDefaultsHint = viewMode === 'default' && !hasAnyOverride

  const showMultivariateOverride = useMemo(() => {
    if (hasUserOverride || !hasValueDiff) return false
    return !!projectFlag?.multivariate_options?.some(
      (opt: any) => Utils.featureStateToValue(opt) === actualValue,
    )
  }, [hasUserOverride, hasValueDiff, projectFlag, actualValue])

  const showSegmentOverride =
    hasAnyOverride && !hasUserOverride && !showMultivariateOverride
  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation()
  if (!environmentFeatureState || !projectFlag) return null

  return (
    <div
      className={classNames('flex-row space list-item clickable py-2', {
        'bg-primary-opacity-5': hasAnyOverride,
        'list-item-xs': isCompact && !hasAnyOverride,
      })}
      key={featureId}
      data-test={dataTest}
      onClick={onClick}
    >
      <Flex
        className={classNames('table-column pt-0', {
          'pb-0': viewMode === 'compact',
        })}
      >
        <div>
          <Flex>
            <div className='d-flex align-items-center'>
              <Tooltip title={<FeatureName name={name} />}>
                {description}
              </Tooltip>
              <TagValues projectId={`${projectId}`} value={projectFlag.tags} />
            </div>

            {hasUserOverride && <IdentityOverrideDescription />}
            {showMultivariateOverride && (
              <MultivariateOverrideDescription controlValue={flagValue} />
            )}
            {showSegmentOverride && (
              <SegmentOverrideDescription
                level={level}
                showEnabledOverride={hasEnabledDiff}
                showValueOverride={!hasEnabledDiff && hasValueDiff}
                controlEnabled={flagEnabled}
                controlValue={flagValue}
              />
            )}
            {showDefaultsHint && (
              <div className='list-item-subtitle'>
                Using environment defaults
              </div>
            )}
          </Flex>
        </div>
      </Flex>

      <div className='table-column' style={{ width: COLUMN_WIDTHS[0] }}>
        <FeatureValue data-test={valueDataTest} value={actualValue} />
      </div>

      <div
        className='table-column'
        style={{ width: COLUMN_WIDTHS[1] }}
        onClick={stopPropagation}
      >
        {Utils.renderWithPermission(
          editPermission,
          permissionDescription,
          <Switch
            disabled={!editPermission}
            data-test={toggleDataTest}
            checked={!!actualEnabled}
            onChange={onToggle}
          />,
        )}
        {!!identity && (
          <CenteredModal
            size='small'
            bodyClassName='p-0'
            title='Toggle Feature'
            isOpen={isToggleConfirmOpen}
            onClose={closeToggleConfirm}
          >
            <ConfirmToggleFeature
              identity={identity}
              identityName={identityName}
              environmentId={environmentId}
              projectFlag={projectFlag}
              environmentFlag={overrideFeatureState ?? undefined}
              onClose={closeToggleConfirm}
              cb={() =>
                toggle({
                  environmentState: environmentFeatureState,
                  featureId,
                  identityId: identity,
                  override: overrideFeatureState,
                })
              }
            />
          </CenteredModal>
        )}
      </div>
      {level === 'identity' && (
        <div
          className='table-column p-0'
          style={{ width: COLUMN_WIDTHS[2] }}
          onClick={stopPropagation}
        >
          <FeatureOverrideCTA
            identifier={identifier}
            identity={identity}
            environmentId={environmentId}
            projectFlag={projectFlag}
            environmentFeatureState={environmentFeatureState}
            hasUserOverride={hasUserOverride}
            overrideFeatureState={overrideFeatureState}
            level={level}
          />
        </div>
      )}
    </div>
  )
}

export default FeatureOverrideRow
