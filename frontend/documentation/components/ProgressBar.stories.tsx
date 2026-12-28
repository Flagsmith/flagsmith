import type { Meta, StoryObj } from 'storybook'

import ProgressBar from 'components/base/ProgressBar'

const meta: Meta<typeof ProgressBar> = {
  args: { label: 'Upload progress', value: 0.4 },
  component: ProgressBar,
  parameters: { layout: 'padded' },
  title: 'Components/Feedback/ProgressBar',
}
export default meta

type Story = StoryObj<typeof ProgressBar>

export const Continuous: Story = {}

export const Empty: Story = { args: { value: 0 } }

export const Full: Story = { args: { value: 1 } }

export const Small: Story = { args: { size: 'sm' } }

export const Segmented: Story = {
  args: { label: 'Setup progress', segments: 3, size: 'sm', value: 2 / 3 },
}

export const Decorative: Story = {
  args: { decorative: true, label: undefined, value: 0.25 },
}
