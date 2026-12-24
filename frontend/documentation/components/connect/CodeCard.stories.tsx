import React from 'react'
import type { Meta, StoryObj } from 'storybook'

import Chip from 'components/base/Chip'
import CodeCard from 'components/connect/CodeCard'

const meta: Meta<typeof CodeCard> = {
  args: {
    code: 'npm install flagsmith',
    headerLeft: <Chip size='sm'>Shell</Chip>,
    language: 'bash',
  },
  component: CodeCard,
  parameters: {
    docs: {
      description: {
        component:
          'A copyable, syntax-highlighted code block with a header strip. Owns its own "Copied" feedback (announced via aria-live) and is theme-adaptive via semantic tokens - a light editor in light mode, dark in dark mode.',
      },
    },
    layout: 'padded',
  },
  title: 'Components/Connect/CodeCard',
}
export default meta

type Story = StoryObj<typeof CodeCard>

export const Install: Story = {}

export const Wire: Story = {
  args: {
    code: "import flagsmith from 'flagsmith'\nflagsmith.init({ environmentID: 'ser.abc123EXAMPLEkey' })\nconst showDemo = flagsmith.hasFeature('show_demo_button')",
    headerLeft: <Chip size='sm'>JavaScript</Chip>,
    language: 'javascript',
  },
}
