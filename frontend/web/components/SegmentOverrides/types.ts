import { FlagsmithValue, SegmentManagedBy } from 'common/types/responses'
import { CompareSource, CompareTarget } from 'components/diff/useCompareTargets'

export type SegmentOverrideVariation = {
  id?: number
  multivariate_feature_option: number
  percentage_allocation: number
}

// Some sources give the segment as an object rather than its id.
export type SegmentOverrideSegment = number | { id: number }

export type SegmentOverride = {
  id?: number
  name?: string
  segment: SegmentOverrideSegment
  segment_name?: string
  enabled?: boolean
  value?: FlagsmithValue
  priority: number
  is_feature_specific?: boolean
  is_system_segment?: boolean
  segment_managed_by?: SegmentManagedBy
  multivariate_options?: SegmentOverrideVariation[]
  toRemove?: boolean
  [key: string]: unknown
}

export type SegmentOverrideCompare = {
  source: CompareTarget
  sourceDescriptor: CompareSource
}

export type SelectedSegment = {
  label: string
  value: number
}

export type SortEnd = { newIndex: number; oldIndex: number }
