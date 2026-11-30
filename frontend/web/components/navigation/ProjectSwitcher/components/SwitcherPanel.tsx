import { FC } from 'react'
import Button from 'components/base/forms/Button'
import EmptyState from 'components/EmptyState'
import useSwitcher from 'components/navigation/ProjectSwitcher/hooks/useSwitcher'
import SwitcherPopoverLayout from './SwitcherPopoverLayout'
import SwitcherSheetLayout from './SwitcherSheetLayout'

type SwitcherPanelProps = {
  asSheet: boolean
  close: () => void
  projectId?: number
}

const SwitcherPanel: FC<SwitcherPanelProps> = ({
  asSheet,
  close,
  projectId,
}) => {
  const switcher = useSwitcher(close)
  const { organisation, organisations, projects } = switcher
  const Layout = asSheet ? SwitcherSheetLayout : SwitcherPopoverLayout

  return (
    <Layout
      organisation={organisation}
      onCreateOrganisation={switcher.createOrganisation}
      onCreateProject={switcher.createProject}
      organisationList={{
        ...organisations,
        itemName: 'organisations',
        label: 'Organisations',
        onSelect: (item) => switcher.pickOrganisation(item.id),
        selectedId: organisation?.id,
      }}
      projectList={{
        empty: (
          <EmptyState
            icon='layers'
            title='No projects yet'
            description='Projects hold your environments and flags.'
            action={
              switcher.createProject && (
                <Button theme='text' onClick={switcher.createProject}>
                  Create a project
                </Button>
              )
            }
          />
        ),
        ...projects,
        itemName: 'projects',
        onSelect: switcher.openProject,
        selectedId: projectId,
      }}
    />
  )
}

export default SwitcherPanel
