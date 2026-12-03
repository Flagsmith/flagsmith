import { useEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import { StoreStateType } from 'common/store'
import { FeatureSavedPayload } from 'common/featureListSlice'

const selectFeatureList = (state: StoreStateType) => state.featureList

export const useFeatureList = () => useSelector(selectFeatureList)

// Calls back after each feature save that happens while mounted.
export const useOnFeatureSaved = (
  callback: (payload: FeatureSavedPayload) => void,
) => {
  const { lastSaved, savedCount } = useFeatureList()
  const callbackRef = useRef(callback)
  callbackRef.current = callback
  const seen = useRef(savedCount)
  useEffect(() => {
    if (savedCount === seen.current) return
    seen.current = savedCount
    callbackRef.current(lastSaved ?? {})
  }, [savedCount, lastSaved])
}

// Calls back after each failed feature save that happens while mounted.
export const useOnFeatureSaveFailed = (callback: (error: unknown) => void) => {
  const { error, errorCount } = useFeatureList()
  const callbackRef = useRef(callback)
  callbackRef.current = callback
  const seen = useRef(errorCount)
  useEffect(() => {
    if (errorCount === seen.current) return
    seen.current = errorCount
    callbackRef.current(error)
  }, [errorCount, error])
}
