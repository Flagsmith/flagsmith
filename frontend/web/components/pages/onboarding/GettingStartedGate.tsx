import React, { FC, useEffect, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import ConfigProvider from 'common/providers/ConfigProvider'
import Project from 'common/project'
import {
  getStoredOnboardingVariant,
  hasLeftOnboarding,
  isOnboardingPreviewRequest,
  startOnboardingPreview,
} from 'common/utils/onboardingEntry'
import GettingStartedPage from 'components/pages/GettingStartedPage'
import GettingStartedHub from 'components/pages/getting-started/GettingStartedHub'
import OnboardingFlow from './OnboardingFlow'

const GettingStartedGate: FC = () => {
  const history = useHistory()
  const { pathname, search } = useLocation()
  // ?preview=onboarding runs onboarding again. Read before the first render
  // so the gate below already sees the reset.
  const [isPreview] = useState(() => {
    const requested = isOnboardingPreviewRequest(search, Project.env)
    if (requested) startOnboardingPreview()
    return requested
  })
  // Drops the param, so a reload resumes the preview instead of resetting it.
  useEffect(() => {
    if (isPreview) history.replace(pathname)
  }, [isPreview, history, pathname])

  // The entry decision made at routing time decides the flow; users without
  // one get the legacy page. Onboarding runs once: after leaving it, the
  // single page arm lands on the hub instead.
  if (getStoredOnboardingVariant() !== 'single_page') {
    return <GettingStartedPage />
  }
  return hasLeftOnboarding() ? <GettingStartedHub /> : <OnboardingFlow />
}

export default ConfigProvider(GettingStartedGate)
