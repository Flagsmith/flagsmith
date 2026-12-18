import { FC, ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import classNames from 'classnames'
import {
  autoUpdate,
  flip,
  FloatingFocusManager,
  FloatingPortal,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from '@floating-ui/react'
import { useBreakpoint } from 'common/hooks/useBreakpoint'
import BottomSheet from './BottomSheet'
import { useExitAnimation, useResizeMotion } from './motion'
import './Popover.scss'

export type PopoverTriggerProps = Record<string, unknown> & {
  ref: (node: Element | null) => void
}

// Only these have a matching animation origin in Popover.scss.
export type PopoverPlacement =
  | 'bottom-start'
  | 'bottom-end'
  | 'top-start'
  | 'top-end'

const TRIGGER_GAP = 6
const WINDOW_PADDING = 8

export type PopoverProps = {
  'aria-label': string
  renderTrigger: (props: PopoverTriggerProps, isOpen: boolean) => ReactNode
  // A function gets close, and whether the panel is the phone sheet
  children: ReactNode | ((close: () => void, asSheet: boolean) => ReactNode)
  placement?: PopoverPlacement
  // The phone sheet is always a dialog; a menu goes inside it
  role?: 'dialog' | 'menu'
  // Applies to the desktop panel only; the phone sheet sizes itself.
  className?: string
}

const Popover: FC<PopoverProps> = ({
  'aria-label': ariaLabel,
  children,
  className,
  placement = 'bottom-start',
  renderTrigger,
  role = 'dialog',
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)
  const asSheet = useBreakpoint('isPhone')
  // Escape closes this on keydown, and a parent reactstrap modal on keyup, so
  // the keyup of that press is swallowed
  const closedByEscape = useRef(false)
  // Back or forward closes it; navigating from inside closes it already
  useEffect(() => {
    const closeOnPop = () => setIsOpen(false)
    window.addEventListener('popstate', closeOnPop)
    return () => window.removeEventListener('popstate', closeOnPop)
  }, [])
  // Crossing the phone breakpoint swaps the sheet for the panel, and the
  // trigger it anchors to may be hidden on the other side
  useEffect(() => setIsOpen(false), [asSheet])

  const { context, refs, x, y } = useFloating({
    middleware: [
      offset(TRIGGER_GAP),
      flip(),
      shift({ padding: WINDOW_PADDING }),
      // Caps the panel at the space left in the window; it scrolls past that.
      size({
        apply({ availableHeight, elements }) {
          elements.floating.style.setProperty(
            '--ds-popover-max-height',
            `${Math.max(0, availableHeight)}px`,
          )
        },
        padding: WINDOW_PADDING,
      }),
    ],
    onOpenChange: (open, _event, reason) => {
      closedByEscape.current = !open && reason === 'escape-key'
      setIsOpen(open)
    },
    open: isOpen,
    placement,
    // Position with top/left so the CSS entry animation owns `transform`.
    transform: false,
    whileElementsMounted: autoUpdate,
  })
  const { closing, mounted, onExitEnd } = useExitAnimation(isOpen)
  const resizeRef = useResizeMotion()
  const panelRef = useCallback(
    (node: HTMLElement | null) => {
      refs.setFloating(node)
      const stopResizeMotion = resizeRef(node)
      // Returning a cleanup means React never calls this with null, so
      // detach here
      return () => {
        stopResizeMotion?.()
        refs.setFloating(null)
      }
    },
    [refs, resizeRef],
  )
  const { getFloatingProps, getReferenceProps } = useInteractions([
    useClick(context),
    // The sheet handles its own dismiss and role
    useDismiss(context, { enabled: !asSheet }),
    useRole(context, { enabled: !asSheet, role }),
  ])

  return (
    <>
      {renderTrigger(
        {
          ref: refs.setReference,
          // The trigger can sit in a clickable row, so stop what activates it
          ...getReferenceProps({
            onClick: (e) => e.stopPropagation(),
            onKeyDown: (e) => {
              if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
            },
            onKeyUp: (e) => {
              if (e.key !== 'Escape' || !closedByEscape.current) return
              closedByEscape.current = false
              e.stopPropagation()
            },
          }),
          // useRole is off for the sheet, so state the popup here
          ...(asSheet && {
            'aria-expanded': isOpen,
            'aria-haspopup': role,
          }),
        },
        isOpen,
      )}
      {asSheet ? (
        <BottomSheet open={isOpen} onOpenChange={setIsOpen} title={ariaLabel}>
          {typeof children === 'function' ? children(close, asSheet) : children}
        </BottomSheet>
      ) : (
        mounted && (
          <FloatingPortal>
            <FloatingFocusManager context={context} modal={false}>
              <div
                ref={panelRef}
                // Runtime position from Floating UI.
                style={{
                  '--ds-popover-x': `${x}px`,
                  '--ds-popover-y': `${y}px`,
                }}
                className={classNames(
                  'ds-popover',
                  { 'ds-popover--closing': closing },
                  className,
                )}
                data-placement={context.placement}
                aria-label={ariaLabel}
                // React bubbles portal clicks to a clickable row behind the trigger
                {...getFloatingProps({
                  onAnimationEnd: onExitEnd,
                  onClick: (e) => e.stopPropagation(),
                })}
              >
                {typeof children === 'function'
                  ? children(close, asSheet)
                  : children}
              </div>
            </FloatingFocusManager>
          </FloatingPortal>
        )
      )}
    </>
  )
}

export default Popover
