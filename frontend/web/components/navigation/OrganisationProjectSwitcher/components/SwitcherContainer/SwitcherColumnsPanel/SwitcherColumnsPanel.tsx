import { FC } from 'react'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import SwitcherList from 'components/navigation/OrganisationProjectSwitcher/components/SwitcherList'
import { SwitcherPanelProps } from 'components/navigation/OrganisationProjectSwitcher/types'

import './SwitcherColumnsPanel.scss'

const ColumnsCreateAction: FC<{ label: string; onClick?: () => void }> = ({
  label,
  onClick,
}) =>
  onClick ? (
    <BareButton
      className='d-flex align-items-center justify-content-center gap-2 w-100 mt-auto px-3 pt-3 pb-1 border-top text-action'
      onClick={onClick}
    >
      <Icon name='plus' width={16} />
      <BodyText inline weight='semibold'>
        {label}
      </BodyText>
    </BareButton>
  ) : null

// Desktop: organisations beside the projects of the one picked
const SwitcherColumnsPanel: FC<SwitcherPanelProps> = ({
  onCreateOrganisation,
  onCreateProject,
  organisation,
  organisationListProps,
  projectListProps,
}) => (
  <div className='switcher-columns-panel d-flex'>
    <div className='switcher-columns-panel__organisations p-2 bg-surface-subtle border-end'>
      <SwitcherList
        {...organisationListProps}
        footer={
          <ColumnsCreateAction
            label='New organisation'
            onClick={onCreateOrganisation}
          />
        }
      />
    </div>
    <div className='switcher-columns-panel__projects p-2'>
      <SwitcherList
        key={organisation?.id}
        {...projectListProps}
        // No name while organisations load or after they fail
        label={
          organisation?.name ? `Projects in ${organisation.name}` : 'Projects'
        }
        autoFocus
        footer={
          !!projectListProps.items?.length && (
            <ColumnsCreateAction
              label='New project'
              onClick={onCreateProject}
            />
          )
        }
      />
    </div>
  </div>
)

export default SwitcherColumnsPanel
