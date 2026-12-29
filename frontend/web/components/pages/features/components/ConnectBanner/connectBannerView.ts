export type ConnectBannerView = 'none' | 'waiting'

type ConnectBannerInput = {
  // undefined while the status loads; null until the app's first evaluation.
  firstEvaluatedAt: string | null | undefined
  isError: boolean
}

// Shows until the app's first evaluation. A failed or pending status shows
// nothing, so it never reads as "not connected".
export const getConnectBannerView = ({
  firstEvaluatedAt,
  isError,
}: ConnectBannerInput): ConnectBannerView =>
  !isError && firstEvaluatedAt === null ? 'waiting' : 'none'
