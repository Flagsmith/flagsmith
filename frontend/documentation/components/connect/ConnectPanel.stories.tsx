import type { Meta, StoryObj } from 'storybook'

import ConnectPanel from 'components/connect/ConnectPanel'

const meta: Meta<typeof ConnectPanel> = {
  args: {
    environmentKey: 'ser.abc123EXAMPLEkey',
    featureName: 'show_demo_button',
  },
  component: ConnectPanel,
  parameters: {
    docs: {
      description: {
        component:
          'Two ways to connect an app to a real flag, shared by onboarding and the features page: a "Connect with AI" tab (an agent-agnostic, zero-auth prompt carrying the real env key + flag) and a "Connect your code" tab (an SDK selector built on Chip, with install + wire snippets per language). Nothing is faked - the prompt and snippets carry the user\'s real env key + flag.',
      },
    },
    layout: 'padded',
  },
  title: 'Components/Connect/ConnectPanel',
}
export default meta

type Story = StoryObj<typeof ConnectPanel>

export const Default: Story = {}

export const CustomFlagName: Story = {
  args: { featureName: 'enable_new_checkout' },
}
