import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import SdkPicker from 'components/connect/SdkPicker'
import { SDK_LANGS, SdkLang } from 'components/connect/sdkLangs'

const meta: Meta<typeof SdkPicker> = {
  component: SdkPicker,
  parameters: {
    docs: {
      description: {
        component:
          'The SDK / framework picker: popular SDKs as quick-pick Chips, the long tail behind "More". Controlled - the selected SDK lives in the parent.',
      },
    },
    layout: 'padded',
  },
  title: 'Components/Connect/SdkPicker',
}
export default meta

type Story = StoryObj<typeof SdkPicker>

const Controlled = ({ initial = SDK_LANGS[0] }: { initial?: SdkLang }) => {
  const [selected, setSelected] = useState<SdkLang>(initial)
  return <SdkPicker selected={selected} onSelect={setSelected} />
}

export const Default: Story = {
  render: () => <Controlled />,
}

// An SDK from the long tail, with More collapsed: More stands in for it.
export const SelectedUnderMore: Story = {
  render: () => <Controlled initial={SDK_LANGS[SDK_LANGS.length - 1]} />,
}
