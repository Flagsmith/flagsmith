import { useEffect, useRef } from 'react'
import { ConnectBannerStatus } from './connectBannerState'
import { trackConnectBannerViewed } from './tracking'

// One view event per state the banner shows, however often it re-renders.
export const useTrackBannerView = (status: ConnectBannerStatus) => {
  const tracked = useRef(new Set<ConnectBannerStatus>())
  useEffect(() => {
    if (status === 'none' || tracked.current.has(status)) return
    tracked.current.add(status)
    trackConnectBannerViewed(status)
  }, [status])
}
