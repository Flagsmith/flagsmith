import { FC } from 'react'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import SwitcherList from 'components/navigation/ProjectSwitcher/components/SwitcherList'
import { SwitcherLayoutProps } from 'components/navigation/ProjectSwitcher/types'

import './SwitcherPopoverLayout.scss'

const PopoverCreateAction: FC<{ label: string; onClick?: () => void }> = ({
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
const SwitcherPopoverLayout: FC<SwitcherLayoutProps> = ({
  onCreateOrganisation,
  onCreateProject,
  organisation,
  organisationList,
  projectList,
}) => (
  <div className='d-flex'>
    <div className='switcher-popover__organisations p-2 bg-surface-subtle border-end'>
      <SwitcherList
        {...organisationList}
        footer={
          <PopoverCreateAction
            label='New organisation'
            onClick={onCreateOrganisation}
          />
        }
      />
    </div>
    <div className='switcher-popover__projects p-2'>
      <SwitcherList
        key={organisation?.id}
        {...projectList}
        label={`Projects in ${organisation?.name ?? ''}`}
        autoFocus
        footer={
          !!projectList.items?.length && (
            <PopoverCreateAction
              label='New project'
              onClick={onCreateProject}
            />
          )
        }
      />
    </div>
  </div>
)

export default SwitcherPopoverLayout
