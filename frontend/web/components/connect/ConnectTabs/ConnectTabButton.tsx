import React, { KeyboardEvent, ReactNode, Ref } from 'react'
import classNames from 'classnames'
import { BodyText } from 'components/base/typography'

export type ConnectTabButtonProps = {
  id: string
  label: ReactNode
  selected: boolean
  // Pushes the tab to the trailing edge of the row (via ms-auto).
  alignEnd?: boolean
  onSelect: () => void
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void
  ref?: Ref<HTMLButtonElement>
}

// A single tab within ConnectTabs. Roving tabindex and keyboard navigation
// are owned by the parent tablist (which holds the ref and the key handler);
// this just renders one role="tab" button wired to its panel by id.
const ConnectTabButton = ({
  alignEnd,
  id,
  label,
  onKeyDown,
  onSelect,
  ref,
  selected,
}: ConnectTabButtonProps) => (
  <button
    ref={ref}
    type='button'
    role='tab'
    id={id}
    aria-selected={selected}
    aria-controls={`${id}-panel`}
    tabIndex={selected ? 0 : -1}
    className={classNames('connect-tabs__tab', {
      'connect-tabs__tab--active': selected,
      'ms-auto': alignEnd,
    })}
    onClick={onSelect}
    onKeyDown={onKeyDown}
  >
    <BodyText inline size='lg' weight='semibold'>
      {label}
    </BodyText>
  </button>
)

export default ConnectTabButton
