import React, { FC } from 'react'
import ConfigProvider from 'common/providers/ConfigProvider'
import {
  getStoredOnboardingVariant,
  hasLeftOnboarding,
} from 'common/utils/onboardingEntry'
import GettingStartedPage from 'components/pages/GettingStartedPage'
import GettingStartedHub from 'components/pages/getting-started/GettingStartedHub'
import OnboardingFlow from './OnboardingFlow'

const GettingStartedGate: FC = () => {
  // The entry decision made at routing time decides the flow; users without
  // one get the legacy page. Onboarding runs once: after leaving it, the
  // single page arm lands on the hub instead.
  if (getStoredOnboardingVariant() !== 'single_page') {
    return <GettingStartedPage />
  }
  return hasLeftOnboarding() ? <GettingStartedHub /> : <OnboardingFlow />
}

export default ConfigProvider(GettingStartedGate)
