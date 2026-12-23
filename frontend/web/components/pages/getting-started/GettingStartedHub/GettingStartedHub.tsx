import React, { FC } from 'react'
import Button from 'components/base/forms/Button'
import Link from 'components/base/link'
import { BodyText, HeadingText } from 'components/base/typography'
import { ExternalLinkIcon } from 'components/icons'
import { openChat } from 'common/loadChat'
import Utils from 'common/utils/utils'
import { links, resources } from 'components/onboarding/data/onboarding.data'
import { getDocSections } from 'components/pages/getting-started/docSections'
import { useGettingStarted } from 'components/pages/getting-started/hooks/useGettingStarted'
import DocCardLink from './DocCardLink'
import PathCard from './PathCard'
import ResourceCard from './ResourceCard'
import './GettingStartedHub.scss'

// Where people land after onboarding: their next steps, then the same
// resources main's Getting started page offers, grouped like the docs.
const GettingStartedHub: FC = () => {
  const { projectName, sdkLabel, steps } = useGettingStarted()
  const sections = getDocSections({ isSaas: !!Utils.isSaas(), sdkLabel })

  return (
    <div className='gs-hub'>
      <header className='gs-hub__header gs-reveal'>
        <HeadingText level={1}>Getting started</HeadingText>
        <BodyText muted>
          {projectName ? (
            <>
              Your next steps on <strong>{projectName}</strong>, and where to
              learn more.
            </>
          ) : (
            'Your next steps, and where to learn more.'
          )}
        </BodyText>
      </header>

      <PathCard steps={steps} />

      {sections.map((section) => (
        <section
          key={section.title}
          className='gs-hub__section gs-reveal'
          aria-label={section.title}
        >
          <div className='gs-hub__section-head'>
            <HeadingText level={2} size='sm'>
              {section.title}
            </HeadingText>
            {!!section.description && (
              <BodyText size='sm' muted>
                {section.description}
              </BodyText>
            )}
          </div>
          <div className='gs-hub__grid'>
            {section.cards.map((card) => (
              <DocCardLink key={card.title} {...card} />
            ))}
          </div>
        </section>
      ))}

      <section className='gs-hub__section gs-reveal' aria-label='Read more'>
        <div className='gs-hub__section-head'>
          <HeadingText level={2} size='sm'>
            Read more
          </HeadingText>
          <BodyText size='sm' muted>
            Guides from the Flagsmith team.
          </BodyText>
        </div>
        <div className='gs-hub__resources'>
          {resources.map((resource) => (
            <ResourceCard key={resource.url} {...resource} />
          ))}
        </div>
      </section>

      <section className='gs-hub__section gs-reveal' aria-label='Community'>
        <HeadingText level={2} size='sm'>
          Community
        </HeadingText>
        <ul className='gs-hub__community'>
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                target='_blank'
                className='gs-hub__community-link'
              >
                {link.title}
                <ExternalLinkIcon width={14} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <BodyText size='sm' muted>
          Questions?{' '}
          <Button theme='text' size='small' onClick={() => openChat()}>
            Let us know
          </Button>
        </BodyText>
      </section>
    </div>
  )
}

export default GettingStartedHub
