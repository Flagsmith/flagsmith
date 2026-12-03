import React, { ComponentType } from 'react'
import { useSelector } from 'react-redux'
import flagsmith from '@flagsmith/flagsmith'
import { StoreStateType } from 'common/store'
import { initFlagsmith } from 'common/flagsmithInit'

initFlagsmith()

const selectConfig = (state: StoreStateType) => state.config

// Passes Flagsmith's loading state and flag readers, and re-renders when the
// flags change.
export default function ConfigProvider(
  WrappedComponent: ComponentType<any>,
): ComponentType<any> {
  const WithConfig = (props: Record<string, unknown>) => {
    const { error, isLoading } = useSelector(selectConfig)
    return (
      <WrappedComponent
        isLoading={isLoading}
        error={error}
        {...props}
        getValue={flagsmith.getValue}
        hasFeature={flagsmith.hasFeature}
      />
    )
  }
  return WithConfig
}
