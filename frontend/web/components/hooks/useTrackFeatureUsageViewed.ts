import { useContext, useEffect } from 'react'
import API from 'project/api'
import Constants from 'common/constants'
import TabSelectedContext from 'components/navigation/TabMenu/TabSelectedContext'

/** Tracks each time the tab showing a flag's usage is selected. */
export const useTrackFeatureUsageViewed = (
  featureId: number,
  environmentId: number,
) => {
  const isSelected = useContext(TabSelectedContext)
  useEffect(() => {
    if (isSelected) {
      API.trackEvent(
        Constants.events.VIEW_FEATURE_USAGE(featureId, environmentId),
      )
    }
  }, [environmentId, featureId, isSelected])
}
