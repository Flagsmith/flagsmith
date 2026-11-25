import React from 'react'
import type { Meta, StoryObj } from 'storybook'

import SidebarLink from 'components/navigation/SidebarLink'
import { withRouter } from './_decorators'
import { FeaturesIcon, LayersIcon, SettingsIcon } from 'components/icons'

const meta: Meta = {
  decorators: [withRouter],
  parameters: { layout: 'padded' },
  title: 'Components/Navigation/SidebarLink',
}
export default meta

type Story = StoryObj

export const Default: Story = {
  render: () => (
    <div style={{ width: 240 }}>
      <SidebarLink to='/features' icon={FeaturesIcon}>
        Features
      </SidebarLink>
    </div>
  ),
}

export const AllStates: Story = {
  render: () => (
    <div className='d-flex flex-column gap-1' style={{ width: 240 }}>
      <SidebarLink to='/features' icon={FeaturesIcon}>
        Features
      </SidebarLink>
      <SidebarLink to='/segments' icon={LayersIcon}>
        Segments
      </SidebarLink>
      <SidebarLink to='/settings' icon={SettingsIcon}>
        Settings
      </SidebarLink>
    </div>
  ),
}
