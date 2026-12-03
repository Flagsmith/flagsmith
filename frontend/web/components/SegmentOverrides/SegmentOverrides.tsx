import Row from 'components/base/grid/Row'
import { openConfirm } from 'components/modals/base/Modal'
import React, { FC, useEffect, useReducer, useRef, useState } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import filter from 'lodash/filter'
import find from 'lodash/find'
import {
  getCurrentEnvironment,
  getCurrentProject,
} from 'common/hooks/useCurrentProject'
import { useGetEnvironmentQuery } from 'common/services/useEnvironment'
import { useGetSegmentQuery } from 'common/services/useSegment'
import {
  canMoveSegmentOverride,
  getNextSegmentOverridePriority,
  moveSegmentOverride,
} from 'common/utils/segmentOverridePriorities'
import Utils from 'common/utils/utils'
import {
  FlagsmithValue,
  MultivariateOption,
  ProjectFlag,
  Segment,
} from 'common/types/responses'
import CreateSegmentModal from 'components/modals/CreateSegment'
import SegmentSelect from 'components/SegmentSelect'
import JSONReference from 'components/JSONReference'
import Icon from 'components/icons/Icon'
import SegmentOverrideLimit from 'components/SegmentOverrideLimit'
import CompareSegmentOverride from 'components/diff/CompareSegmentOverride'
import Button from 'components/base/forms/Button'
import SegmentOverrideList from './SegmentOverrideList'
import SortableSegmentOverrideList from './SortableSegmentOverrideList'
import { SegmentOverrideProps } from './SegmentOverride'
import {
  SegmentOverride,
  SegmentOverrideCompare,
  SegmentOverrideSegment,
  SegmentOverrideVariation,
  SelectedSegment,
  SortEnd,
} from './types'

export type SegmentOverridesProps = {
  controlEnabled?: boolean
  controlValue: FlagsmithValue
  disableCreate?: boolean
  environmentId: string
  feature: number
  hideViewSegment?: SegmentOverrideProps['hideViewSegment']
  highlightSegmentId?: number
  id?: number
  is4Eyes?: boolean
  multivariateOptions?: MultivariateOption[]
  name?: string
  onChange: (value: SegmentOverride[]) => void
  onCompareChange?: (comparing: boolean) => void
  onRemove?: () => void
  onViewDependencies?: () => void
  projectFlag?: ProjectFlag
  projectId: number
  readOnly?: boolean
  setShowCreateSegment: (show: boolean) => void
  showCreateSegment?: boolean
  showEditSegment?: boolean
  value?: SegmentOverride[]
}

const SegmentOverrides: FC<SegmentOverridesProps> = ({
  controlValue,
  disableCreate,
  environmentId,
  feature,
  hideViewSegment,
  highlightSegmentId,
  id,
  is4Eyes,
  multivariateOptions,
  name,
  onChange,
  onCompareChange,
  onRemove,
  onViewDependencies,
  projectFlag,
  projectId,
  readOnly,
  setShowCreateSegment,
  showCreateSegment,
  value,
}) => {
  const [compare, setCompareState] = useState<SegmentOverrideCompare | null>(
    null,
  )
  const [segmentEditId, setSegmentEditId] = useState<SegmentOverrideSegment>()
  const [selectedSegment, setSelectedSegment] =
    useState<SelectedSegment | null>()
  // Edits change value in place, so a removal re-renders to show itself.
  const [, forceRender] = useReducer((count: number) => count + 1, 0)

  const { data: environment } = useGetEnvironmentQuery({ id: environmentId })
  const totalSegmentOverrides = environment?.total_segment_overrides ?? 0

  // Preselects the highlighted segment, once each time it changes, unless it
  // already has an override.
  const [preselect, setPreselect] = useState<{ id: number }>()
  useEffect(() => {
    if (!highlightSegmentId) return
    if (value?.find((v) => v.segment === highlightSegmentId)) return
    setPreselect({ id: highlightSegmentId })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightSegmentId])
  const { data: preselectedSegment } = useGetSegmentQuery(
    preselect ? { id: preselect.id, projectId } : skipToken,
  )
  const appliedPreselect = useRef<{ id: number } | undefined>(undefined)
  useEffect(() => {
    if (
      !preselect ||
      preselectedSegment?.id !== preselect.id ||
      appliedPreselect.current === preselect
    ) {
      return
    }
    appliedPreselect.current = preselect
    setSelectedSegment({
      label: preselectedSegment.name,
      value: preselectedSegment.id,
    })
  }, [preselect, preselectedSegment])

  const setCompare = (newCompare: SegmentOverrideCompare | null) => {
    setCompareState(newCompare)
    onCompareChange?.(!!newCompare)
  }

  const addItem = (segment: SelectedSegment) => {
    const newValues = (value || []).map((val) => ({
      ...val,
      priority: val.priority,
    }))
    const matchingValue = newValues.find((v) => v.segment === segment.value)
    if (matchingValue) {
      matchingValue.toRemove = false
      onChange(newValues)
      return
    }
    const newValue: SegmentOverride = {
      environment: getCurrentEnvironment(environmentId)?.id,
      feature,
      feature_segment_value: {
        enabled: false,
        environment: getCurrentEnvironment(environmentId)?.id,
        feature,
        feature_segment: null,
        feature_state_value: Utils.valueToFeatureState(`${controlValue || ''}`),
      },
      priority: getNextSegmentOverridePriority(newValues),
      segment: segment.value,
      segment_name: segment.label,
      value: `${controlValue || ''}`,
    }
    onChange(newValues.concat([newValue]))
    setSelectedSegment(null)
    setTimeout(() => {
      const container = document.querySelector('.tabs-content .tab-active')
      if (container) {
        container.scrollTop = container.scrollHeight
      }
    }, 0)
  }

  const selectSegment = (segment: SelectedSegment) => {
    setSelectedSegment(segment)
    addItem(segment)
  }

  const confirmRemove = (i: number) => {
    if (!value) return
    if (!value[i].id) {
      onChange(filter(value, (v, index) => index !== i))
      if (onRemove) {
        onRemove()
      }
      return
    }
    openConfirm({
      body: (
        <div>
          {`Are you sure you want to delete this segment override?${
            is4Eyes
              ? ''
              : ' This will be applied when you click Update Segment Overrides and cannot be undone.'
          }`}
        </div>
      ),
      destructive: true,
      onYes: () => {
        value[i].toRemove = true
        forceRender()
        // Notify the parent like every other edit does, so a removal counts
        // as a change when creating a change request.
        onChange(value)
      },
      title: 'Delete Segment Override',
      yesText: 'Confirm',
    })
  }

  const setValue = (i: number, newValue: FlagsmithValue) => {
    if (!value) return
    value[i].value = newValue
    onChange(value)
  }

  const setVariations = (i: number, variations: SegmentOverrideVariation[]) => {
    if (!value) return
    value[i].multivariate_options = variations
    onChange(value)
  }

  const toggle = (i: number) => {
    if (!value) return
    value[i].enabled = !value[i].enabled
    onChange(value)
  }

  const onSortEnd = ({ newIndex, oldIndex }: SortEnd) => {
    if (!value || !canMoveSegmentOverride(value, oldIndex, newIndex)) {
      return
    }
    const moved = moveSegmentOverride(value, oldIndex, newIndex)
    if (moved) {
      onChange(moved)
    }
  }

  if (compare) {
    return (
      <div>
        <div className='mb-3'>
          <Button theme='text' size='small' onClick={() => setCompare(null)}>
            <Icon name='arrow-left' width={16} />
            Back to segment overrides
          </Button>
        </div>
        <CompareSegmentOverride
          projectId={projectId}
          environmentId={environmentId}
          featureId={feature}
          source={compare.source}
          sourceDescriptor={compare.sourceDescriptor}
        />
      </div>
    )
  }
  const segmentFilter = (segment: Segment) => {
    if (segment.feature && segment.feature !== feature) return false
    // A cohort-managed segment only has members in its own environment.
    if (segment.cohort && segment.cohort.environment_api_key !== environmentId)
      return false
    if (id && id !== segment.id) return false
    const foundSegment = find(value, (v) => v.segment === segment.id)
    return !value || !foundSegment || !!foundSegment.toRemove
  }
  const InnerComponent =
    id || readOnly ? SegmentOverrideList : SortableSegmentOverrideList

  const visibleValues = value && value.filter((v) => !v.toRemove)

  const maxSegmentOverridesAllowed =
    getCurrentProject()?.max_segment_overrides_allowed ?? undefined
  const segmentOverrideLimitAlert = Utils.calculateRemainingLimitsPercentage(
    totalSegmentOverrides,
    maxSegmentOverridesAllowed,
  )

  const isLimitReached =
    !!segmentOverrideLimitAlert && segmentOverrideLimitAlert.percentage >= 100
  return (
    <div>
      <div className='mt-2 mb-2'>
        {!id && !disableCreate && !showCreateSegment && !readOnly && (
          <Row className='text-start gap-2'>
            <div className='flex-1'>
              <SegmentSelect
                className='w-100'
                disabled={isLimitReached}
                projectId={`${projectId}`}
                data-test='select-segment'
                placeholder='Create a Segment Override...'
                filter={segmentFilter}
                value={selectedSegment?.value}
                onChange={(segment: SelectedSegment) => {
                  if (highlightSegmentId) {
                    setSelectedSegment(segment)
                  } else {
                    selectSegment(segment)
                  }
                }}
              />
            </div>
            {highlightSegmentId && selectedSegment && (
              <Button
                disabled={isLimitReached}
                onClick={() => addItem(selectedSegment)}
                data-test='create-segment-override-btn'
                className='align-self-start'
              >
                Create
              </Button>
            )}
          </Row>
        )}
        {showCreateSegment && !segmentEditId && (
          <div className='create-segment-overrides'>
            <CreateSegmentModal
              onComplete={(segment: Segment) => {
                setShowCreateSegment(false)
                if (!selectedSegment) {
                  selectSegment({ label: segment.name, value: segment.id })
                }
              }}
              onCancel={() => {
                setShowCreateSegment(false)
              }}
              condensed
              feature={feature}
              environmentId={environmentId}
              projectId={projectId}
            />
          </div>
        )}
        {showCreateSegment && segmentEditId && (
          <CreateSegmentModal
            className='my-2'
            segment={segmentEditId}
            condensed
            onComplete={() => {
              setSegmentEditId(undefined)
              setShowCreateSegment(false)
            }}
            onCancel={() => {
              setSegmentEditId(undefined)
              setShowCreateSegment(false)
            }}
            environmentId={environmentId}
            projectId={projectId}
          />
        )}
        {visibleValues && !!visibleValues.length && !showCreateSegment && (
          <div className='overflow-visible'>
            {!id && (
              <div className='my-4'>
                <SegmentOverrideLimit
                  id={environmentId}
                  maxSegmentOverridesAllowed={maxSegmentOverridesAllowed}
                />
              </div>
            )}

            {value && (
              <>
                <InnerComponent
                  disabled={readOnly}
                  id={id}
                  name={name}
                  controlValue={controlValue}
                  setCompare={setCompare}
                  multivariateOptions={multivariateOptions}
                  confirmRemove={confirmRemove}
                  setVariations={setVariations}
                  toggle={toggle}
                  setValue={setValue}
                  readOnly={readOnly}
                  environmentId={environmentId}
                  projectId={projectId}
                  setShowCreateSegment={setShowCreateSegment}
                  items={value.map((v) => ({
                    ...v,
                  }))}
                  setSegmentEditId={setSegmentEditId}
                  onSortEnd={onSortEnd}
                  onViewDependencies={onViewDependencies}
                  projectFlag={projectFlag}
                  hideViewSegment={hideViewSegment}
                  highlightSegmentId={highlightSegmentId}
                />
                <div className='text-start mt-4'>
                  <JSONReference
                    showNamesButton
                    title={'Segment Overrides'}
                    json={value}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default SegmentOverrides
