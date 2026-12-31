export const xAxisIntervalFor = (pointCount: number) =>
  Math.max(0, Math.ceil(pointCount / 12) - 1)
