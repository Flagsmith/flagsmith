import type { Meta, StoryObj } from 'storybook'

import { OnboardingResourceNames } from 'components/pages/onboarding/OnboardingHeader'

const meta: Meta<typeof OnboardingResourceNames> = {
  args: {
    caseSensitive: true,
    featureName: 'show_demo_button',
    organisationName: 'Acme Inc',
    projectName: 'Web App',
  },
  component: OnboardingResourceNames,
  parameters: {
    docs: {
      description: {
        component:
          'The sentence naming the resources we pre-created in the single_page flow, with organisation, project and flag editable in place. The page that assembles the flow owns the rename handlers.',
      },
    },
    layout: 'padded',
  },
  title: 'Pages/Onboarding/OnboardingResourceNames',
}
export default meta

type Story = StoryObj<typeof OnboardingResourceNames>

export const Default: Story = {}

export const LongNames: Story = {
  args: {
    featureName: 'enable_the_brand_new_checkout_experience_v2',
    organisationName: 'A Very Long Organisation Name That Wraps',
    projectName: 'Customer-Facing Marketing Website Project',
  },
}

export const ShortNames: Story = {
  args: {
    featureName: 'beta',
    organisationName: 'Co',
    projectName: 'App',
  },
}
