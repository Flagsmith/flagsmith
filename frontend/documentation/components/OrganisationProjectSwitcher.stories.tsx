import type { Meta, StoryObj } from 'storybook'
import { userEvent, within } from 'storybook/test'

import SwitcherColumnsPanel from 'components/navigation/OrganisationProjectSwitcher/components/SwitcherContainer/SwitcherColumnsPanel'
import SwitcherStepsPanel from 'components/navigation/OrganisationProjectSwitcher/components/SwitcherContainer/SwitcherStepsPanel'
import EmptyState from 'components/EmptyState'
import Button from 'components/base/forms/Button'

const noop = () => undefined

const organisations = [
  { id: 1, name: 'Acme' },
  { id: 2, name: 'Acme Labs' },
]

const projects = [
  { id: 10, name: 'Web app' },
  { id: 11, name: 'Mobile app' },
  { id: 12, name: 'Payments API' },
  { id: 13, name: 'Marketing site' },
  { id: 14, name: 'Internal tools' },
]

const noProjects = (
  <EmptyState
    icon='layers'
    title='No projects yet'
    description='Projects hold your environments and flags.'
    action={
      <Button variant='text' onClick={noop}>
        Create a project
      </Button>
    }
  />
)

const meta: Meta<typeof SwitcherColumnsPanel> = {
  args: {
    onCreateOrganisation: noop,
    onCreateProject: noop,
    organisation: organisations[0],
    organisationListProps: {
      itemName: 'organisations',
      items: organisations,
      label: 'Organisations',
      onSelect: noop,
      selectedId: 1,
    },
    projectListProps: {
      empty: noProjects,
      itemName: 'projects',
      items: projects,
      onSelect: noop,
      selectedId: 10,
    },
  },
  component: SwitcherColumnsPanel,
  decorators: [
    // The popover's frame, or the sheet's on the phone stories
    (Story, { parameters }) =>
      parameters.sheet ? (
        <div className='bg-surface-default p-3'>
          <Story />
        </div>
      ) : (
        <div className='d-inline-flex bg-surface-default border rounded-lg shadow-lg overflow-hidden'>
          <Story />
        </div>
      ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'The organisation and project switcher opened from the breadcrumb chevrons. A popover with two panes on desktop, a bottom sheet on phones. These stories render the panels with fixed data; the switcher itself loads organisations and projects.',
      },
    },
    layout: 'centered',
  },
  title: 'Components/Navigation/OrganisationProjectSwitcher',
}
export default meta

type Story = StoryObj<typeof SwitcherColumnsPanel>

export const Default: Story = {}

export const Loading: Story = {
  args: {
    projectListProps: {
      ...meta.args?.projectListProps,
      isLoading: true,
      items: [],
    },
  },
}

export const LoadError: Story = {
  args: {
    projectListProps: {
      ...meta.args?.projectListProps,
      isError: true,
      items: undefined,
      onRetry: noop,
    },
  },
}

export const NoProjects: Story = {
  args: {
    projectListProps: { ...meta.args?.projectListProps, items: [] },
  },
}

export const NoSearchResults: Story = {
  play: async ({ canvasElement }) => {
    const search = within(canvasElement).getByLabelText('Search projects')
    await userEvent.type(search, 'billing')
  },
}

export const LongNames: Story = {
  args: {
    organisation: { id: 1, name: 'Acme Corporation International Holdings' },
    organisationListProps: {
      ...meta.args?.organisationListProps,
      items: [
        { id: 1, name: 'Acme Corporation International Holdings' },
        { id: 2, name: 'Acme Labs' },
      ],
    },
    projectListProps: {
      ...meta.args?.projectListProps,
      items: [
        { id: 10, name: 'Customer facing web application, production' },
        ...projects.slice(1),
      ],
    },
  },
}

// Without permission the create actions are left out, not disabled
export const NoCreatePermission: Story = {
  args: {
    onCreateOrganisation: undefined,
    onCreateProject: undefined,
  },
}

// Without create permission, the empty list leads to the organisation instead
export const NoProjectsNoCreatePermission: Story = {
  args: {
    onCreateOrganisation: undefined,
    onCreateProject: undefined,
    projectListProps: {
      ...meta.args?.projectListProps,
      empty: (
        <EmptyState
          icon='layers'
          title='No projects yet'
          description='Projects hold your environments and flags.'
          action={
            <Button variant='text' onClick={noop}>
              Go to organisation
            </Button>
          }
        />
      ),
      items: [],
    },
  },
}

const phone: Story = {
  globals: { viewport: { isRotated: false, value: 'mobile1' } },
  parameters: { layout: 'fullscreen', sheet: true },
  render: SwitcherStepsPanel,
}

export const Sheet: Story = phone

export const SheetOrganisations: Story = {
  ...phone,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: /Change/ }),
    )
  },
}
