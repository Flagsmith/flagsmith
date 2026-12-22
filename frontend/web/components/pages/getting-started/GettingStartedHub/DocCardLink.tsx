import React, { FC } from 'react'
import Link from 'components/base/link'
import { BodyText } from 'components/base/typography'
import { ArrowRightIcon, ClockIcon } from 'components/icons'
import { DocCard } from 'components/pages/getting-started/docSections'

// The whole card is the link, like the docs landing page.
const DocCardLink: FC<DocCard> = ({
  badge,
  description,
  href,
  icon: Icon,
  minutes,
  title,
}) => (
  <Link href={href} target='_blank' variant='surface' className='gs-card'>
    <span className='gs-card__top'>
      <span className='gs-card__tile' aria-hidden>
        <Icon width={18} />
      </span>
      {!!badge && <span className='gs-card__badge'>{badge}</span>}
      {!badge && !!minutes && (
        <span className='gs-card__time'>
          <ClockIcon width={12} aria-hidden />
          {minutes} min
        </span>
      )}
    </span>
    <BodyText weight='semibold' className='gs-card__title'>
      {title}
    </BodyText>
    <BodyText size='sm' muted className='gs-card__description'>
      {description}
    </BodyText>
    <span className='gs-card__more'>
      Learn more
      <ArrowRightIcon width={14} aria-hidden className='gs-card__arrow' />
    </span>
  </Link>
)

export default DocCardLink
