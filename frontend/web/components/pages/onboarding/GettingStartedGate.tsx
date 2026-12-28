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
  // ?preview=onboarding puts this browser in the new flow, whenever it's added.
  const isPreview = isOnboardingPreviewRequest(search, Project.env)
  // Kept after the query is dropped, so the flow still asks the questions.
  const [fromPreview, setFromPreview] = useState(false)
  useEffect(() => {
    if (!isPreview) return
    startOnboardingPreview()
    setFromPreview(true)
    history.replace(pathname)
  }, [isPreview, history, pathname])

  // Nothing until the preview arm is stored, so the gate below sees it.
  if (isPreview) return null

  // The entry decision made at routing time decides the flow; users without
  // one get the legacy page.
  const variant = getStoredOnboardingVariant()

  return variant === 'new_flow' ? (
    <OnboardingFlow askQuestions={fromPreview} />
  ) : (
    <GettingStartedPage />
  )
}

export default ConfigProvider(GettingStartedGate)
