import { FC, useState } from 'react'
import BareButton from 'components/base/forms/BareButton'
import Button from 'components/base/forms/Button'
import IconButton from 'components/base/IconButton'
import EmptyState from 'components/EmptyState'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import CreateOrganisationModal from 'components/modals/CreateOrganisation'
import SwitcherList, { SwitcherListItem } from './SwitcherList'
import useSwitcherData from './useSwitcherData'

type SwitcherPanelProps = {
  asSheet: boolean
  close: () => void
  projectId?: number
}

type Step = 'projects' | 'organisations'

const SwitcherPanel: FC<SwitcherPanelProps> = ({
  asSheet,
  close,
  projectId,
}) => {
  const data = useSwitcherData(close)
  const { organisation, organisationsQuery, projectsQuery } = data
  const [step, setStep] = useState<Step>('projects')
  const [organisationSearch, setOrganisationSearch] = useState('')
  const [projectSearch, setProjectSearch] = useState('')

  const createOrganisation = () => {
    close()
    openModal('Create Organisation', <CreateOrganisationModal />, 'side-modal')
  }
  const createProject = () => {
    document.location = `/organisation/${organisation?.id}/projects/?create=1`
  }
  const pickOrganisation = (item: SwitcherListItem) => {
    data.pickOrganisation(item.id)
    setProjectSearch('')
    setStep('projects')
  }

  // On the sheet a create action is a full-width button, in the popover a link
  const action = (label: string, onClick: () => void) =>
    asSheet ? (
      <Button theme='outline' className='w-100' onClick={onClick}>
        <Icon name='plus' width={20} /> {label}
      </Button>
    ) : (
      <BareButton
        className='d-flex align-items-center gap-2 w-100 mt-auto px-3 pt-3 pb-1 border-top text-action'
        onClick={onClick}
      >
        <Icon name='plus' width={16} />
        <BodyText inline weight='semibold'>
          {label}
        </BodyText>
      </BareButton>
    )

  const organisations = (
    <SwitcherList
      label='Organisations'
      noun='organisations'
      items={organisationsQuery.data?.results}
      selectedId={organisation?.id}
      onSelect={pickOrganisation}
      search={organisationSearch}
      onSearchChange={setOrganisationSearch}
      isLoading={organisationsQuery.isLoading}
      isError={organisationsQuery.isError}
      onRetry={organisationsQuery.refetch}
      footer={
        data.canCreateOrganisation &&
        action('New organisation', createOrganisation)
      }
    />
  )

  const hasProjects = !!projectsQuery.data?.length
  const projects = (
    <SwitcherList
      label={asSheet ? 'Projects' : `Projects in ${organisation?.name ?? ''}`}
      noun='projects'
      items={projectsQuery.data}
      selectedId={projectId}
      onSelect={data.openProject}
      search={projectSearch}
      onSearchChange={setProjectSearch}
      // The phone sheet moves focus itself once it has slid in
      autoFocus={!asSheet}
      isLoading={projectsQuery.isLoading}
      isError={projectsQuery.isError}
      onRetry={projectsQuery.refetch}
      empty={
        <EmptyState
          icon='layers'
          title='No projects yet'
          description='Projects hold your environments and flags.'
          action={
            data.canCreateProject && (
              <Button theme='text' onClick={createProject}>
                Create a project
              </Button>
            )
          }
        />
      }
      footer={
        data.canCreateProject &&
        hasProjects &&
        action('New project', createProject)
      }
    />
  )

  if (!asSheet) {
    return (
      <div className='d-flex'>
        <div className='org-project-switcher__organisations p-2 bg-surface-subtle border-end'>
          {organisations}
        </div>
        <div className='org-project-switcher__projects p-2'>{projects}</div>
      </div>
    )
  }

  if (step === 'organisations') {
    return (
      <div className='org-project-switcher--sheet d-flex flex-column gap-1'>
        <div className='d-flex'>
          <IconButton
            autoFocus
            variant='ghost'
            size='small'
            aria-label='Back to projects'
            onClick={() => setStep('projects')}
          >
            <Icon name='arrow-left' width={16} />
          </IconButton>
        </div>
        {organisations}
      </div>
    )
  }

  return (
    <div className='org-project-switcher--sheet d-flex flex-column gap-1'>
      <BareButton
        className='d-flex align-items-center gap-2 w-100 px-3 py-2 rounded-md bg-surface-subtle text-start'
        onClick={() => setStep('organisations')}
      >
        <span className='d-flex flex-column flex-1 overflow-hidden'>
          <BodyText inline size='xs' weight='semibold' muted>
            Organisation
          </BodyText>
          <BodyText inline weight='semibold' className='text-truncate'>
            {organisation?.name}
          </BodyText>
        </span>
        <BodyText inline weight='semibold' className='text-action'>
          Change
        </BodyText>
        <Icon name='chevron-right' width={16} />
      </BareButton>
      {projects}
    </div>
  )
}

export default SwitcherPanel
