import React from 'react'
import type { Meta, StoryObj } from 'storybook'

import {
  Button,
  buttonSizes,
  buttonVariants,
} from 'components/base/forms/Button'
import type { ButtonType } from 'components/base/forms/Button'
import { Icon } from 'components/icons'

const meta: Meta<ButtonType> = {
  argTypes: {
    children: {
      control: 'text',
      description: 'Button label content. Compose icons via `<Icon>` children.',
    },
    disabled: {
      control: 'boolean',
      description: 'Disables the button, preventing interaction.',
    },
    size: {
      control: 'select',
      description: 'Size of the button.',
      options: buttonSizes,
      table: { defaultValue: { summary: 'default' } },
    },
    variant: {
      control: 'select',
      description: 'Visual variant of the button.',
      options: buttonVariants,
      table: { defaultValue: { summary: 'primary' } },
    },
  },
  args: {
    children: 'Button',
    disabled: false,
    size: 'default',
    variant: 'primary',
  },
  component: Button,
  parameters: { chromatic: { disableSnapshot: false }, layout: 'centered' },
  title: 'Components/Button',
}

export default meta

type Story = StoryObj<ButtonType>

export const Default: Story = {}

export const Variants: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'All available button variants. Use `primary` for main actions, `secondary` for alternatives, `outline` for low-emphasis actions, `danger` for destructive actions, and `success` for positive confirmations.',
      },
    },
  },
  render: () => (
    <div className='d-flex align-items-center flex-wrap gap-2'>
      <Button variant='primary'>Primary</Button>
      <Button variant='secondary'>Secondary</Button>
      <Button variant='outline'>Outline</Button>
      <Button variant='danger'>Danger</Button>
      <Button variant='success'>Success</Button>
      <Button variant='tertiary'>Tertiary</Button>
      <Button variant='text'>Text</Button>
    </div>
  ),
}

export const Sizes: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Button sizes from large to extra-extra small.',
      },
    },
  },
  render: () => (
    <div className='d-flex align-items-center flex-wrap gap-2'>
      <Button size='large'>Large</Button>
      <Button size='default'>Default</Button>
      <Button size='small'>Small</Button>
      <Button size='xSmall'>Extra Small</Button>
      <Button size='xxSmall'>XX Small</Button>
    </div>
  ),
}

export const Disabled: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Disabled buttons are non-interactive and visually muted.',
      },
    },
  },
  render: () => (
    <div className='d-flex align-items-center flex-wrap gap-2'>
      <Button variant='primary' disabled>
        Primary
      </Button>
      <Button variant='secondary' disabled>
        Secondary
      </Button>
      <Button variant='danger' disabled>
        Danger
      </Button>
      <Button variant='outline' disabled>
        Outline
      </Button>
    </div>
  ),
}

export const WithIcons: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Icons compose via children — pass `<Icon>` JSX directly alongside the label. Button handles icon+label spacing internally.',
      },
    },
  },
  render: () => (
    <div className='d-flex align-items-center flex-wrap gap-2'>
      <Button variant='primary'>
        <Icon name='plus' />
        Add Item
      </Button>
      <Button variant='danger'>
        <Icon name='trash-2' />
        Delete
      </Button>
      <Button variant='outline'>
        Next
        <Icon name='chevron-right' />
      </Button>
    </div>
  ),
}
