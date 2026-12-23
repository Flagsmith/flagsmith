import React, { FC } from 'react'
import Link from 'components/base/link'
import { BodyText } from 'components/base/typography'
import { ArrowRightIcon } from 'components/icons'
import { Resource } from 'components/onboarding/data/onboarding.data'

// Main's titles carry their kind ("eBook | ..."), shown here as a label.
const splitTitle = (title: string) => {
  const [kind, ...rest] = title.split(' | ')
  return rest.length
    ? { kind, name: rest.join(' | ') }
    : { kind: null, name: title }
}

const ResourceCard: FC<Resource> = ({ description, image, title, url }) => {
  const { kind, name } = splitTitle(title)
  return (
    <Link href={url} target='_blank' variant='surface' className='gs-resource'>
      <span className='gs-resource__cover'>
        <img {...image} alt='' loading='lazy' />
      </span>
      <div className='gs-resource__text'>
        {!!kind && <span className='gs-resource__kind'>{kind}</span>}
        <BodyText weight='semibold'>{name}</BodyText>
        <BodyText size='sm' muted>
          {description}
        </BodyText>
        <span className='gs-card__more'>
          Read it
          <ArrowRightIcon width={14} aria-hidden className='gs-card__arrow' />
        </span>
      </div>
    </Link>
  )
}

export default ResourceCard
