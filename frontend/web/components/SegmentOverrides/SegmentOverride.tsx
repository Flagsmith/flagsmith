import { E2E } from 'common/utils/e2e'
import Row from 'components/base/grid/Row'
import React, { ComponentProps, FC, Ref, useState } from 'react'
import classNames from 'classnames'
import moment from 'moment'
import ValueEditor from 'components/ValueEditor'
import ControlWeightChip from 'components/mv/ControlWeightChip'
import { VariationOptions } from 'components/mv/VariationOptions'
import { useOnFeatureSaved } from 'common/hooks/useFeatureList'
import Permission from 'common/providers/Permission'
import Icon from 'components/icons/Icon'
import Tooltip from 'components/Tooltip'
import Switch from 'components/Switch'
import SegmentsIcon from 'components/icons/SegmentsIcon'
import SegmentOverrideActions from 'components/SegmentOverrideActions'
import SystemSegmentOverrideLabel from 'components/segments/SystemSegmentOverrideLabel'
import SystemSegmentOverrideLink from 'components/segments/SystemSegmentOverrideLink'
import Utils from 'common/utils/utils'
import { EnvironmentPermission } from 'common/types/permissions.types'
import {
  FlagsmithValue,
  MultivariateOption,
  ProjectFlag,
} from 'common/types/responses'
import { getSegmentId } from './getSegmentId'
import {
  SegmentOverride as SegmentOverrideType,
  SegmentOverrideCompare,
  SegmentOverrideSegment,
  SegmentOverrideVariation,
  SortEnd,
} from './types'

export type SegmentOverrideProps = {
  confirmRemove: () => void
  controlValue: FlagsmithValue
  disabled?: boolean
  dragHandleRef?: Ref<HTMLDivElement>
  environmentId: string
  hideViewSegment?: ComponentProps<
    typeof SegmentOverrideActions
  >['hideViewSegment']
  highlightSegmentId?: number
  id?: number
  index: number
  multivariateOptions?: MultivariateOption[]
  name?: string
  onSortEnd: (sort: SortEnd) => void
  onViewDependencies?: () => void
  projectFlag?: ProjectFlag
  projectId: number
  readOnly?: boolean
  setCompare: (compare: SegmentOverrideCompare) => void
  setSegmentEditId: (id: SegmentOverrideSegment) => void
  setShowCreateSegment: (show: boolean) => void
  setValue: (value: FlagsmithValue) => void
  setVariations: (
    index: number,
    option: MultivariateOption,
    variations: SegmentOverrideVariation[],
  ) => void
  toggle: () => void
  value: SegmentOverrideType
}

const getOverrideLabel = (override: SegmentOverrideType) =>
  override.name || override.segment_name || `Segment ${override.segment}`

// Same sum as Utils.calculateControl, which expects feature options rather
// than an override's allocations.
const getControlPercentage = (variations?: SegmentOverrideVariation[]) => {
  if (!variations || !variations.length) {
    return 100
  }
  const total = variations.reduce(
    (sum, variation) => sum + (variation.percentage_allocation || 0),
    0,
  )
  return parseFloat((100 - total).toFixed(2))
}

const SegmentOverride: FC<SegmentOverrideProps> = ({
  confirmRemove,
  controlValue,
  disabled,
  dragHandleRef,
  environmentId,
  hideViewSegment,
  highlightSegmentId,
  id,
  index,
  multivariateOptions,
  name,
  onSortEnd,
  onViewDependencies,
  projectFlag,
  projectId,
  readOnly: readOnlyProp,
  setCompare,
  setSegmentEditId,
  setShowCreateSegment,
  setValue,
  setVariations,
  toggle,
  value: v,
}) => {
  const [changedLocally, setChanged] = useState(false)
  // Clears the unsaved marker after each feature save.
  useOnFeatureSaved(() => setChanged(false))

  // System segment overrides are managed by what owns them.
  const isSystemSegment = !!v?.is_system_segment
  const readOnly = readOnlyProp || isSystemSegment

  const mvOptions = multivariateOptions?.map((mv) => {
    const foundMv = v.multivariate_options?.find(
      (option) => option.multivariate_feature_option === mv.id,
    )
    if (foundMv) {
      return foundMv
    }
    return {
      multivariate_feature_option: mv.id,
      percentage_allocation: 0,
    }
  })
  const changed = !v.id || changedLocally
  const showValue = !(multivariateOptions && multivariateOptions.length)
  const canCompare =
    showValue && v.value !== '' && v.value !== null && v.value !== undefined
  const onCompare = () => {
    setCompare({
      source: {
        enabled: !!v.enabled,
        // Not read when comparing, but part of the target shape.
        group: 'Segment Overrides',
        label: getOverrideLabel(v),
        value: v.value ?? null,
      },
      sourceDescriptor: {
        kind: 'segment',
        segmentId: getSegmentId(v.segment),
      },
    })
  }
  const onValueChange = (newValue: string) => {
    setChanged(true)
    setValue(Utils.getTypedValue(newValue))
  }
  const onVariationChange = (
    i: number,
    option: MultivariateOption,
    variationOverrides: SegmentOverrideVariation[],
  ) => {
    setVariations(i, option, variationOverrides)
    setChanged(true)
  }
  const controlPercent = getControlPercentage(mvOptions)
  const isHighlighted = highlightSegmentId && v.segment === highlightSegmentId
  if (!v || v.toRemove) {
    if (id) {
      return (
        <div>
          You have removed this segment override, click save to confirm your
          changes.
        </div>
      )
    }
    return <div />
  }
  return (
    <div
      data-test={`segment-override-${index}`}
      className={classNames('segment-overrides mb-3', {
        'border-2 border-primary': isHighlighted,
        'panel user-select-none panel-without-heading panel--draggable pb-0':
          !id,
      })}
    >
      <Row className='p-0 table-header px-3 py-1' space>
        <div
          ref={dragHandleRef}
          className={classNames('flex flex-1 text-start', {
            'drag-handle': dragHandleRef && !isSystemSegment,
          })}
        >
          {id ? (
            <>
              <Row className='font-weight-medium text-default mb-1'>
                {projectFlag?.description ? (
                  <Tooltip
                    title={
                      <Row>
                        {projectFlag?.name}
                        <span className={'ms-1'}></span>
                        <Icon name='info-outlined' />
                      </Row>
                    }
                  >
                    {projectFlag.description}
                  </Tooltip>
                ) : (
                  projectFlag?.name
                )}
                {v.is_feature_specific && (
                  <div className='chip chip--xs ml-2'>Feature-Specific</div>
                )}
                {changed && <div className='chip chip--xs ml-2'>Unsaved</div>}
              </Row>
              <div className='list-item-footer faint'>
                <Row>
                  <div>
                    Created{' '}
                    {moment(projectFlag?.created_date).format(
                      'Do MMM YYYY HH:mma',
                    )}
                  </div>
                </Row>
              </div>
            </>
          ) : (
            <Row className='fs-small'>
              {/* System segments are named after what manages them. */}
              {isSystemSegment ? (
                <SystemSegmentOverrideLabel
                  managedBy={v.segment_managed_by ?? ''}
                />
              ) : (
                <>
                  <SegmentsIcon
                    className='opacity-50'
                    fill='#9DA4AE'
                    width={16}
                    height={16}
                  />
                  <span className='ms-2 fw-bold text-default mb-0'>
                    {name || v.segment_name}
                  </span>
                  {v.is_feature_specific && (
                    <div className='chip chip--xs ml-2'>Feature-Specific</div>
                  )}
                </>
              )}
              {changed && <div className='chip chip--xs ml-2'>Unsaved</div>}
            </Row>
          )}
        </div>
        <div>
          <Row className='gap-3'>
            {/* Input to adjust order without drag for E2E */}
            {E2E && (
              <input
                readOnly={readOnly}
                data-test={`sort-${index}`}
                onChange={(e) => {
                  setChanged(true)
                  onSortEnd({
                    newIndex: parseInt(Utils.safeParseEventValue(e)),
                    oldIndex: index,
                  })
                }}
                type='text'
              />
            )}
            <Row className='gap-2'>
              {isSystemSegment && (
                <SystemSegmentOverrideLink
                  managedBy={v.segment_managed_by ?? ''}
                  projectId={projectId}
                  environmentId={environmentId}
                  onViewDependencies={onViewDependencies}
                />
              )}
              {/* Compare is read-only, so the actions render outside the
                  MANAGE_SEGMENT_OVERRIDES gate; edit and remove remain gated
                  by canEdit / canRemove below. */}
              <Permission
                id={environmentId}
                permission={EnvironmentPermission.MANAGE_SEGMENT_OVERRIDES}
                level={'environment'}
              >
                {({ permission }) => (
                  <SegmentOverrideActions
                    segmentName={name || getOverrideLabel(v)}
                    hideViewSegment={hideViewSegment}
                    canCompare={canCompare}
                    onCompare={onCompare}
                    onCopyValue={() => {
                      setChanged(true)
                      setValue(Utils.getTypedValue(controlValue))
                    }}
                    canCopyValue={
                      permission &&
                      !readOnly &&
                      !!controlValue &&
                      (!multivariateOptions || !multivariateOptions.length)
                    }
                    canRemove={permission && !disabled && !readOnly}
                    onRemove={confirmRemove}
                    onEdit={() => {
                      if (v.is_feature_specific) {
                        setShowCreateSegment(true)
                        setSegmentEditId(v.segment)
                      } else {
                        window.open(
                          `${document.location.origin}/project/${projectId}/segments/${v.segment}`,
                          '_blank',
                        )
                      }
                    }}
                    canEdit={permission && !isSystemSegment}
                  />
                )}
              </Permission>
            </Row>
          </Row>
        </div>
      </Row>
      {v.segment_managed_by === 'dependency' && (
        <div
          data-test={`segment-override-scope-${index}`}
          className='px-3 mt-2 fs-small text-muted'
        >
          Applies to the whole environment while the flag's prerequisite is off.
        </div>
      )}
      <div className='d-flex px-3 mt-2'>
        <div>
          <div className='me-4'>
            <Tooltip
              title={
                <div className='label-switch justify-content-center d-flex align-items-center gap-1'>
                  <span>Enabled</span> <Icon name='info-outlined' />
                </div>
              }
            >
              Controls whether the feature is enabled for users belonging to
              this segment.
            </Tooltip>
          </div>
          <Switch
            className='mt-4'
            data-test={`segment-override-toggle-${index}`}
            disabled={disabled || isSystemSegment}
            checked={v.enabled}
            onChange={() => {
              if (!readOnly) {
                setChanged(true)
                toggle()
              }
            }}
          />
        </div>
        {showValue ? (
          <>
            <div className='flex-fill overflow-hidden'>
              <ValueEditor
                label='Value'
                disabled={readOnly}
                value={v.value}
                onChange={readOnly ? undefined : onValueChange}
              />
            </div>
          </>
        ) : (
          <div className='flex-1 flex-column'>
            <ValueEditor
              label='Segment Control Value'
              labelAfter={<ControlWeightChip percentage={controlPercent} />}
              value={v.value}
              disabled={readOnly}
              onChange={readOnly ? undefined : onValueChange}
            />
          </div>
        )}
      </div>
      {!!multivariateOptions?.length && (
        <div className='px-3'>
          <VariationOptions
            readOnly
            disabled={!!readOnly}
            // The list is read-only, so variations can't be created,
            // removed or selected here.
            canCreateFeature={false}
            removeVariation={() => {}}
            setValue={() => {}}
            setVariations={() => {}}
            controlValue={controlValue}
            controlPercentage={controlPercent}
            variationOverrides={mvOptions ?? []}
            multivariateOptions={multivariateOptions.map((mv) => {
              const foundMv = v.multivariate_options?.find(
                (option) => option.multivariate_feature_option === mv.id,
              )
              if (foundMv) {
                return {
                  ...mv,
                  default_percentage_allocation: foundMv.percentage_allocation,
                }
              }
              return {
                ...mv,
                default_percentage_allocation: 0,
              }
            })}
            updateVariation={onVariationChange}
            weightTitle='Override Weight %'
          />
        </div>
      )}
    </div>
  )
}

export default SegmentOverride
