import React, { FC, useEffect, useState } from 'react'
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
  // ?preview=onboarding puts this browser in the new flow. Read before the
  // first render so the gate below already sees it.
  const [isPreview] = useState(() => {
    const requested = isOnboardingPreviewRequest(search, Project.env)
    if (requested) startOnboardingPreview()
    return requested
  })
  useEffect(() => {
    if (isPreview) history.replace(pathname)
  }, [isPreview, history, pathname])

  // The entry decision made at routing time decides the flow; users without
  // one get the legacy page.
  const variant = getStoredOnboardingVariant()

  return variant === 'new_flow' ? <OnboardingFlow /> : <GettingStartedPage />
}

export default ConfigProvider(GettingStartedGate)
