import { FC, ReactNode, useId, useState } from 'react'
import cn from 'classnames'
import { colorIconSecondary } from 'common/theme/tokens'
import useCollapsibleHeight from 'common/hooks/useCollapsibleHeight'
import BareButton from 'components/base/forms/BareButton'
import { HeadingLevel, HeadingText } from 'components/base/typography'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import './Accordion.scss'

// card: a section of its own. row: an item in a list, which owns the borders.
export type AccordionVariant = 'card' | 'row'

// Card only: the border takes the status colour, as on Banner.
export type AccordionTone = 'default' | 'warning' | 'success'

export type AccordionProps = {
  // Laid out as a row, so a chip or spinner can follow the text. It sits
  // inside the toggle, so no links or buttons: onDismiss adds a close button
  // beside it.
  title: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  // Pass open to control it, e.g. to keep one item of a list open at a time.
  open?: boolean
  onOpenChange?: (open: boolean) => void
  variant?: AccordionVariant
  tone?: AccordionTone
  // Wraps the toggle in a heading of this level, so the section shows in the
  // page outline. The title then takes the heading's type.
  headingLevel?: HeadingLevel
  // For content with its own padding and type, like a table.
  flush?: boolean
  // Blocks toggling, e.g. while the content loads; keeps the open state.
  disabled?: boolean
  className?: string
  // Shows a close button beside the toggle, for sections a user can put away.
  onDismiss?: () => void
  // Accessible name of the close button.
  dismissLabel?: string
}

const Accordion: FC<AccordionProps> = ({
  children,
  className,
  defaultOpen = false,
  disabled = false,
  dismissLabel = 'Dismiss',
  flush = false,
  headingLevel,
  onDismiss,
  onOpenChange,
  open,
  title,
  tone = 'default',
  variant = 'card',
}) => {
  const [ownOpen, setOwnOpen] = useState(defaultOpen)
  const isOpen = open ?? ownOpen
  const { contentRef, style } = useCollapsibleHeight(isOpen)
  const id = useId()
  const isCard = variant === 'card'

  const toggle = () => {
    if (open === undefined) setOwnOpen(!isOpen)
    onOpenChange?.(!isOpen)
  }

  const toggleButton = (
    <BareButton
      className={cn(
        'ds-accordion__header d-flex w-100 px-3 text-start text-default',
        isCard ? 'gap-2 pt-3' : 'align-items-center gap-3',
        // As in the spec: open content sits right under the title.
        isCard &&
          (isOpen && !flush
            ? 'align-items-start pb-0'
            : 'align-items-center pb-3'),
      )}
      aria-expanded={isOpen}
      aria-controls={`${id}-body`}
      disabled={disabled}
      onClick={toggle}
    >
      <span
        className={cn(
          'ds-accordion__label d-flex align-items-center flex-grow-1',
          isCard ? 'gap-2' : 'gap-3',
        )}
      >
        {title}
      </span>
      <Icon
        name='chevron-down'
        width={isCard ? 24 : 16}
        fill={colorIconSecondary}
        className='ds-accordion__chevron flex-shrink-0'
        aria-hidden
      />
    </BareButton>
  )
  // A heading may hold a button but not the other way round.
  const header = headingLevel ? (
    <HeadingText
      level={headingLevel}
      size='sm'
      className='ds-accordion__heading flex-grow-1'
    >
      {toggleButton}
    </HeadingText>
  ) : (
    toggleButton
  )

  return (
    <div
      className={cn(
        'ds-accordion',
        `ds-accordion--${variant}`,
        {
          'bg-surface-default rounded-lg overflow-hidden': isCard,
          'bg-surface-subtle': !isCard && isOpen,
          [`ds-accordion--${tone}`]: isCard && tone !== 'default',
          'ds-accordion--open': isOpen,
        },
        className,
      )}
    >
      {onDismiss ? (
        <div
          className={cn(
            'd-flex',
            isCard ? 'align-items-start' : 'align-items-center',
          )}
        >
          {header}
          <IconButton
            variant='ghost'
            size='small'
            className='ds-accordion__dismiss me-2'
            aria-label={dismissLabel}
            onClick={onDismiss}
          >
            <Icon name='close' width={16} />
          </IconButton>
        </div>
      ) : (
        header
      )}
      {/* Inert while closed, so its content leaves the tab order. */}
      <div ref={contentRef} style={style} id={`${id}-body`} inert={!isOpen}>
        <div className={cn({ 'ds-accordion__content px-3 pb-3': !flush })}>
          {children}
        </div>
      </div>
    </div>
  )
}

export default Accordion
