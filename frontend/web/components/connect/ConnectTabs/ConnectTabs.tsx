import React, { KeyboardEvent, ReactNode, useRef } from 'react'
import ConnectTabButton from './ConnectTabButton'
import './ConnectTabs.scss'

export type ConnectTabItem<Id extends string = string> = {
  id: Id
  label: ReactNode
  // Pushes this tab to the trailing edge of the row (via ms-auto).
  alignEnd?: boolean
}

type ConnectTabsProps<Id extends string> = {
  tabs: ConnectTabItem<Id>[]
  activeId: Id
  onChange: (id: Id) => void
  'aria-label': string
}

// One-off tablist for the connect panel. We deliberately don't reuse the shared
// navigation Tabs because this design right-aligns one tab ("Connect with AI"),
// which the shared component can't express: it packs tabs left and reserves
// the right slot for a CTA.
//
// Behaviour follows the WAI-ARIA tabs pattern: role tablist/tab, aria-selected,
// roving tabindex, and Arrow/Home/End keys with selection following focus. The
// list owns the refs + key handling; pair it with ConnectTabPanel for the
// content side.
function ConnectTabs<Id extends string>({
  activeId,
  'aria-label': ariaLabel,
  onChange,
  tabs,
}: ConnectTabsProps<Id>) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1
    let next: number
    switch (e.key) {
      case 'ArrowRight':
        next = index === last ? 0 : index + 1
        break
      case 'ArrowLeft':
        next = index === 0 ? last : index - 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = last
        break
      default:
        return
    }
    e.preventDefault()
    onChange(tabs[next].id)
    buttonRefs.current[next]?.focus()
  }

  return (
    <div
      role='tablist'
      aria-label={ariaLabel}
      className='connect-tabs border-bottom d-flex align-items-center gap-2'
    >
      {tabs.map((tab, index) => (
        <ConnectTabButton
          key={tab.id}
          ref={(el) => {
            buttonRefs.current[index] = el
          }}
          id={tab.id}
          label={tab.label}
          alignEnd={tab.alignEnd}
          selected={tab.id === activeId}
          onSelect={() => onChange(tab.id)}
          onKeyDown={(e) => onKeyDown(e, index)}
        />
      ))}
    </div>
  )
}

export default ConnectTabs
