import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import ConnectTabs, { ConnectTabItem } from 'components/connect/ConnectTabs'

const meta: Meta<typeof ConnectTabs> = {
  component: ConnectTabs,
  parameters: {
    docs: {
      description: {
        component:
          "One-off connect tablist following the WAI-ARIA tabs pattern: roving tabindex, Arrow/Home/End keys, aria-selected. A tab can be pushed to the trailing edge with `alignEnd`, the reason this isn't the shared navigation Tabs. Pair with ConnectTabPanel for the content side.",
      },
    },
    layout: 'padded',
  },
  title: 'Components/Connect/ConnectTabs',
}
export default meta

type Story = StoryObj<typeof ConnectTabs>

const Controlled = ({ tabs }: { tabs: ConnectTabItem[] }) => {
  const [active, setActive] = useState(tabs[0].id)
  return (
    <ConnectTabs
      aria-label='Connect your app'
      tabs={tabs}
      activeId={active}
      onChange={setActive}
    />
  )
}

export const Default: Story = {
  render: () => (
    <Controlled
      tabs={[
        { id: 'manual', label: 'Connect your code' },
        { alignEnd: true, id: 'ai', label: 'Connect with AI' },
      ]}
    />
  ),
}

export const ThreeTabs: Story = {
  render: () => (
    <Controlled
      tabs={[
        { id: 'one', label: 'First' },
        { id: 'two', label: 'Second' },
        { alignEnd: true, id: 'three', label: 'Third' },
      ]}
    />
  ),
}
