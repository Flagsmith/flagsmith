// Keeps a progress value inside 0 to 1; anything that isn't a number counts as 0.
export const clampProgress = (value: number): number =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0

// How many of the segments a value fills, rounded to the nearest whole one.
export const getFilledSegments = (value: number, segments: number): number =>
  Math.round(clampProgress(value) * segments)

// A usable segment count: a whole number of at least 1, or 0 for none.
export const toSegmentCount = (segments: number | undefined): number =>
  segments !== undefined && Number.isFinite(segments) && segments >= 1
    ? Math.floor(segments)
    : 0

export const toPercent = (value: number): number =>
  Math.round(clampProgress(value) * 100)
