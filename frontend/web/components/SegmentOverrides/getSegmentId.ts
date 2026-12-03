import { SegmentOverrideSegment } from './types'

export const getSegmentId = (segment: SegmentOverrideSegment) =>
  typeof segment === 'object' && segment !== null ? segment.id : segment
