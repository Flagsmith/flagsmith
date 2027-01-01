import { FC } from 'react'
import Button from 'components/base/forms/Button'
import EmptyState from 'components/EmptyState'
import useSwitcher from 'components/navigation/OrganisationProjectSwitcher/hooks/useSwitcher'
import SwitcherColumnsPanel from './SwitcherColumnsPanel'
import SwitcherStepsPanel from './SwitcherStepsPanel'

type SwitcherContainerProps = {
  asSheet: boolean
  close: () => void
  projectId?: number
}

const SwitcherContainer: FC<SwitcherContainerProps> = ({
  asSheet,
  close,
  projectId,
}) => {
  const switcher = useSwitcher(close)
  const { organisation, organisations, projects } = switcher
  const Panel = asSheet ? SwitcherStepsPanel : SwitcherColumnsPanel

  return (
    <Panel
      organisation={organisation}
      onCreateOrganisation={switcher.createOrganisation}
      onCreateProject={switcher.createProject}
      organisationListProps={{
        ...organisations,
        itemName: 'organisations',
        label: 'Organisations',
        onSelect: (item) => switcher.pickOrganisation(item.id),
        selectedId: organisation?.id,
      }}
      projectListProps={{
        ...projects,
        empty: (
          <EmptyState
            icon='layers'
            title='No projects yet'
            description='Projects hold your environments and flags.'
            // Without create permission, the way in is the organisation itself
            action={
              switcher.createProject ? (
                <Button variant='text' onClick={switcher.createProject}>
                  Create a project
                </Button>
              ) : (
                <Button variant='text' onClick={switcher.openOrganisation}>
                  Go to organisation
                </Button>
              )
            }
          />
        ),
        itemName: 'projects',
        onSelect: switcher.openProject,
        selectedId: projectId,
      }}
    />
  )
}

export default SwitcherContainer
