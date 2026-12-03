import findIndex from 'lodash/findIndex'
import Utils from 'common/utils/utils'
import { mergeChangeSets } from 'common/services/useChangeRequest'
import {
  ChangeRequest,
  FeatureSegment,
  FeatureState,
  Segment,
} from 'common/types/responses'

// Change sets carry the segment's name and kind on the feature segment.
const segmentDetail = (featureSegment: unknown) => {
  if (typeof featureSegment !== 'object' || featureSegment === null) {
    return { is_feature_specific: undefined, segment_name: undefined }
  }
  return {
    is_feature_specific:
      'is_feature_specific' in featureSegment
        ? featureSegment.is_feature_specific
        : undefined,
    segment_name:
      'segment_name' in featureSegment &&
      typeof featureSegment.segment_name === 'string'
        ? featureSegment.segment_name
        : undefined,
  }
}

// A segment override as the feature modal edits it.
export type SegmentOverrideRow = Record<string, any>

// Joins the feature's segments with their states, applies a change
// request's change sets when there is one, and adds unsaved new overrides.
export const buildSegmentOverrides = ({
  changeRequest,
  featureSegments,
  featureStates,
  newSegmentOverrides,
  segments,
}: {
  featureSegments: FeatureSegment[]
  featureStates: FeatureState[]
  changeRequest?: ChangeRequest
  newSegmentOverrides?: SegmentOverrideRow[]
  segments?: Segment[]
}): SegmentOverrideRow[] => {
  const results: SegmentOverrideRow[] = featureSegments.map((v) => ({ ...v }))
  featureStates.forEach((f) => {
    const segmentId = f.feature_segment?.id
    if (!segmentId) return
    const index = findIndex(results, { id: segmentId })
    if (index === -1) return
    results[index].value = Utils.featureStateToValue(f.feature_state_value)
    results[index].enabled = f.enabled
    // Saved back as it is, and the API takes the feature segment's id there.
    results[index].feature_segment_value = {
      ...f,
      feature_segment: segmentId,
    }
    results[index].multivariate_feature_state_values =
      f.multivariate_feature_state_values || []
    results[index].multivariate_options = f.multivariate_feature_state_values
  })

  let overrides: SegmentOverrideRow[]
  if (changeRequest?.change_sets) {
    const merged = mergeChangeSets(
      changeRequest.change_sets,
      featureStates,
      changeRequest.conflicts,
    )
    const toDelete = changeRequest.change_sets.flatMap(
      (changeSet) => changeSet.segment_ids_to_delete_overrides || [],
    )
    overrides = results.map((current) => {
      const changed = merged.find(
        (state) => state.feature_segment?.segment === current.segment,
      )
      const toRemove = toDelete.includes(current.segment)
      if (changed) {
        const detail = segmentDetail(changed.feature_segment)
        return {
          ...current,
          ...changed,
          id: changed.id || current.id,
          is_feature_specific: detail.is_feature_specific,
          multivariate_options: changed.multivariate_feature_state_values || [],
          priority: changed.feature_segment?.priority || 0,
          segment: changed.feature_segment?.segment,
          segment_name: detail.segment_name || current.segment_name,
          toRemove,
          uuid: changed.feature_segment?.uuid || current.uuid,
          value: Utils.featureStateToValue(changed.feature_state_value),
        }
      }
      return toRemove ? { ...current, toRemove } : current
    })
    // Overrides the change request adds.
    merged
      .filter(
        (state) =>
          !!state.feature_segment?.segment &&
          !results.find((r) => r.segment === state.feature_segment?.segment),
      )
      .forEach((state) => {
        const detail = segmentDetail(state.feature_segment)
        overrides.push({
          enabled: state.enabled,
          environment: state.environment,
          feature: state.feature,
          id: state.id,
          is_feature_specific: detail.is_feature_specific,
          multivariate_options: state.multivariate_feature_state_values || [],
          priority: state.feature_segment?.priority || 0,
          segment: state.feature_segment?.segment,
          segment_name:
            detail.segment_name ||
            segments?.find((s) => s.id === state.feature_segment?.segment)
              ?.name ||
            'Unknown Segment',
          uuid: state.feature_segment?.uuid,
          value: Utils.featureStateToValue(state.feature_state_value),
        })
      })
  } else {
    overrides = results.concat(newSegmentOverrides || [])
  }
  // Priorities are kept as stored, as system segment overrides' can't change.
  return overrides.map((v, i) => ({
    ...v,
    originalPriority: v.priority ?? i,
    priority: v.priority ?? i,
  }))
}
