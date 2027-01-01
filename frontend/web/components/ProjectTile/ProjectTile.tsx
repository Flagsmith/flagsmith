import { FC, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import cn from 'classnames'
import BareButton from 'components/base/forms/BareButton'
import BodyText from 'components/base/typography/BodyText'
import Icon, { IconName } from 'components/icons/Icon'
import './ProjectTile.scss'

export type ProjectTileProps = {
  title: string
  // Shows this icon in a dashed tile, for actions such as "Create Project"
  icon?: IconName
  // Background of the first-letter badge, when there is no icon
  colour?: string
  // Renders a link instead of a button
  to?: string
  onClick?: () => void
  disabled?: boolean
  id?: string
  'data-test'?: string
}

const ProjectTile: FC<ProjectTileProps> = ({
  colour,
  disabled,
  icon,
  onClick,
  title,
  to,
  ...rest
}) => {
  const className = cn('project-tile', { 'project-tile--action': !!icon })
  const content: ReactNode = (
    <>
      {icon ? (
        <span className='project-tile__icon'>
          <Icon name={icon} width={32} />
        </span>
      ) : (
        <span
          aria-hidden
          className='project-tile__letter'
          style={{ '--project-tile-colour': colour }}
        >
          {title[0]}
        </span>
      )}
      <BodyText inline weight='medium' className='overflow-hidden'>
        {title}
      </BodyText>
    </>
  )

  if (to) {
    return (
      <Link {...rest} to={to} className={className}>
        {content}
      </Link>
    )
  }

  return (
    <BareButton
      {...rest}
      disabled={disabled}
      onClick={onClick}
      className={className}
    >
      {content}
    </BareButton>
  )
}

export default ProjectTile
