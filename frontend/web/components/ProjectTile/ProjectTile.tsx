import { FC, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import cn from 'classnames'
import BareButton from 'components/base/forms/BareButton'
import BodyText from 'components/base/typography/BodyText'
import Icon, { IconName } from 'components/icons/Icon'
import './ProjectTile.scss'

type LinkTileProps = {
  to: string
  onClick?: never
  disabled?: never
}

type ButtonTileProps = {
  to?: never
  onClick: () => void
  disabled?: boolean
}

export type ProjectTileProps = (LinkTileProps | ButtonTileProps) & {
  title: string
  // Shows this icon in a dashed tile, for actions such as "Create Project"
  icon?: IconName
  // Background of the first-letter badge, when there is no icon
  colour?: string
  id?: string
}

const ProjectTile: FC<ProjectTileProps> = ({
  colour,
  disabled,
  icon,
  id,
  onClick,
  title,
  to,
}) => {
  const className = cn(
    'project-tile d-flex align-items-center gap-3 w-100 px-2 rounded-lg text-decoration-none',
    { 'project-tile--action': !!icon },
  )
  const content: ReactNode = (
    <>
      {icon ? (
        <span className='project-tile__icon d-flex flex-shrink-0 rounded-md bg-surface-muted icon-secondary'>
          <Icon name={icon} width={32} />
        </span>
      ) : (
        <span
          aria-hidden
          className='project-tile__letter d-flex flex-shrink-0 align-items-center justify-content-center rounded-md fw-bold text-uppercase'
          style={{ '--project-tile-colour': colour }}
        >
          {title[0]}
        </span>
      )}
      <BodyText
        inline
        weight='medium'
        className='project-tile__title overflow-hidden text-default'
      >
        {title}
      </BodyText>
    </>
  )

  if (to) {
    return (
      <Link id={id} to={to} className={className}>
        {content}
      </Link>
    )
  }

  return (
    <BareButton
      id={id}
      disabled={disabled}
      onClick={onClick}
      className={className}
    >
      {content}
    </BareButton>
  )
}

export default ProjectTile
