import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'
import { MemoryRouter } from 'react-router-dom'

import Nav, { NavGroup, NavItem } from 'components/base/Nav'
import { ReactLogo } from 'components/connect/logos'
import {
  FeaturesIcon,
  FlaskIcon,
  PeopleIcon,
  SettingsIcon,
} from 'components/icons'

const meta: Meta<typeof NavItem> = {
  component: NavItem,
  parameters: {
    docs: {
      description: {
        component:
          'A vertical nav item. With `to` it is a router link that the router marks active (aria-current="page"); without it, a button for selection lists, where the parent supplies the role, aria-selected and focus handling. Wrap links in Nav, and label runs of items with NavGroup.',
      },
    },
    layout: 'padded',
  },
  title: 'Components/Navigation/Nav',
}
export default meta

type Story = StoryObj<typeof NavItem>

const Frame = ({ children }: { children: React.ReactNode }) => (
  <MemoryRouter initialEntries={['/features']}>
    <div className='d-flex flex-column gap-1'>{children}</div>
  </MemoryRouter>
)

export const Default: Story = {
  render: () => (
    <Frame>
      <NavItem icon={FeaturesIcon}>Features</NavItem>
    </Frame>
  ),
}

export const Active: Story = {
  render: () => (
    <Frame>
      <NavItem icon={FeaturesIcon} active>
        Features
      </NavItem>
    </Frame>
  ),
}

export const WithDescription: Story = {
  render: () => (
    <Frame>
      <NavItem leading={<ReactLogo />} description='Client-side key'>
        React
      </NavItem>
    </Frame>
  ),
}

export const Compact: Story = {
  render: () => (
    <Frame>
      <NavItem size='compact' leading={<ReactLogo />}>
        React Native
      </NavItem>
    </Frame>
  ),
}

export const Disabled: Story = {
  render: () => (
    <Frame>
      <NavItem icon={FlaskIcon} disabled>
        Experiments
      </NavItem>
    </Frame>
  ),
}

// Links: the router marks the current page.
export const Links: Story = {
  render: () => (
    <MemoryRouter initialEntries={['/features']}>
      <Nav aria-label='Environment'>
        <li>
          <NavItem icon={FeaturesIcon} to='/features' size='compact'>
            Features
          </NavItem>
        </li>
        <li>
          <NavItem icon={PeopleIcon} to='/identities' size='compact'>
            Identities
          </NavItem>
        </li>
        <li>
          <NavItem icon={SettingsIcon} to='/settings' size='compact'>
            Environment Settings
          </NavItem>
        </li>
      </Nav>
    </MemoryRouter>
  ),
}

const SelectionList = () => {
  const [selected, setSelected] = useState('React')
  const option = (label: string) => (
    <NavItem
      key={label}
      role='option'
      aria-selected={selected === label}
      tabIndex={selected === label ? 0 : -1}
      active={selected === label}
      size='compact'
      onClick={() => setSelected(label)}
    >
      {label}
    </NavItem>
  )
  return (
    <div role='listbox' aria-label='SDK'>
      <NavGroup role='group' label='Popular'>
        {['React', 'JavaScript', 'Node.js'].map(option)}
      </NavGroup>
    </div>
  )
}

// A selection list: the consumer owns the listbox semantics.
export const Grouped: Story = {
  render: () => <SelectionList />,
}
