import { FC, useState } from 'react'
import BareButton from 'components/base/forms/BareButton'
import Button from 'components/base/forms/Button'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import SwitcherList from 'components/navigation/OrganisationProjectSwitcher/components/SwitcherList'
import { SwitcherPanelProps } from 'components/navigation/OrganisationProjectSwitcher/types'
import './SwitcherStepsPanel.scss'

const StepsCreateAction: FC<{ label: string; onClick?: () => void }> = ({
  label,
  onClick,
}) =>
  onClick ? (
    <Button variant='outline' className='w-100' onClick={onClick}>
      <Icon name='plus' width={20} /> {label}
    </Button>
  ) : null

// Phones: projects first, with a step into the organisations
const SwitcherStepsPanel: FC<SwitcherPanelProps> = ({
  onCreateOrganisation,
  onCreateProject,
  organisation,
  organisationListProps,
  projectListProps,
}) => {
  const [step, setStep] = useState<'projects' | 'organisations'>('projects')
  const { onSelect: pickOrganisation, ...organisations } = organisationListProps

  if (step === 'organisations') {
    return (
      <div className='switcher-steps-panel d-flex flex-column gap-1'>
        <div className='d-flex align-items-center gap-1'>
          <IconButton
            autoFocus
            variant='ghost'
            size='small'
            aria-label='Back to projects'
            onClick={() => setStep('projects')}
          >
            <Icon name='arrow-left' width={16} />
          </IconButton>
          <BodyText weight='semibold'>{organisations.label}</BodyText>
        </div>
        <SwitcherList
          {...organisations}
          asSheet
          hideLabel
          onSelect={(organisation) => {
            pickOrganisation(organisation)
            setStep('projects')
          }}
          footer={
            <StepsCreateAction
              label='New organisation'
              onClick={onCreateOrganisation}
            />
          }
        />
      </div>
    )
  }

  return (
    <div className='switcher-steps-panel d-flex flex-column gap-1'>
      <BareButton
        className='d-flex align-items-center gap-2 w-100 px-3 py-2 rounded-md bg-surface-subtle text-start'
        onClick={() => setStep('organisations')}
      >
        <span className='d-flex flex-column flex-grow-1 overflow-hidden'>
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
      <SwitcherList
        key={organisation?.id}
        {...projectListProps}
        asSheet
        label='Projects'
        footer={
          !!projectListProps.items?.length && (
            <StepsCreateAction label='New project' onClick={onCreateProject} />
          )
        }
      />
    </div>
  )
}

export default SwitcherStepsPanel
