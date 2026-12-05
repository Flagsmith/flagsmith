import React, { FC, ReactNode } from 'react'

export type OnboardingTabPanelProps = {
  // Must match the id of the tab that controls this panel.
  tabId: string
  active: boolean
  className?: string
  children: ReactNode
}

// Hidden rather than removed, so choices made in it survive a tab switch.
// No tabIndex: Tab moves straight to the first control inside.
const OnboardingTabPanel: FC<OnboardingTabPanelProps> = ({
  active,
  children,
  className,
  tabId,
}) => (
  <div
    id={`${tabId}-panel`}
    role='tabpanel'
    aria-labelledby={tabId}
    // Display utilities such as d-flex would override hidden
    className={active ? className : undefined}
    hidden={!active}
  >
    {children}
  </div>
)

export default OnboardingTabPanel
