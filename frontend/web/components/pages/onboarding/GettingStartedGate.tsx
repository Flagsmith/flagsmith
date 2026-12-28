import React, { FC, useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import ConfigProvider from 'common/providers/ConfigProvider'
import Project from 'common/project'
import {
  getStoredOnboardingVariant,
  isOnboardingPreviewRequest,
  startOnboardingPreview,
} from 'common/utils/onboardingEntry'
import GettingStartedPage from 'components/pages/GettingStartedPage'
import OnboardingFlow from './OnboardingFlow'

const GettingStartedGate: FC = () => {
  const history = useHistory()
  const { pathname, search } = useLocation()
  // ?preview=onboarding puts this browser in the new flow, whenever it's added.
  const isPreview = isOnboardingPreviewRequest(search, Project.env)
  useEffect(() => {
    if (!isPreview) return
    startOnboardingPreview()
    history.replace(pathname)
  }, [isPreview, history, pathname])

  // Nothing until the preview state is reset, so the flow mounts fresh after it.
  if (isPreview) return null

  // The entry decision made at routing time decides the flow; users without
  // one get the legacy page.
  const variant = getStoredOnboardingVariant()

  return variant === 'new_flow' ? <OnboardingFlow /> : <GettingStartedPage />
}

export default ConfigProvider(GettingStartedGate)
