import { AnimationEvent, FC, ReactNode, useId, useRef } from 'react'
import { HeadingText } from 'components/base/typography'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import {
  FloatingFocusManager,
  FloatingOverlay,
  FloatingPortal,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from '@floating-ui/react'
import showInTopLayer from 'components/base/Popover/showInTopLayer'
import './BottomSheet.scss'

type BottomSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
}

const BottomSheet: FC<BottomSheetProps> = ({
  children,
  onOpenChange,
  open,
  title,
}) => {
  const { context, refs } = useFloating({ onOpenChange, open })
  const { getFloatingProps } = useInteractions([
    useDismiss(context, { outsidePressEvent: 'mousedown' }),
    useRole(context, { role: 'dialog' }),
  ])
  const sheetRef = useRef<HTMLDivElement | null>(null)
  const titleId = useId()

  // The sheet takes focus, not its first item: an input there would open the
  // phone keyboard over the list. Focusing during the slide-in also cuts the
  // animation short (Safari jumps), so focus once it has finished.
  const onAnimationEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget)
      sheetRef.current?.focus({ preventScroll: true })
  }

  if (!open) return null

  // No animation runs with reduced motion, so the focus manager focuses on open
  const prefersReducedMotion = !!window.matchMedia?.(
    '(prefers-reduced-motion: reduce)',
  ).matches

  return (
    <FloatingPortal>
      <FloatingOverlay
        ref={showInTopLayer}
        popover='manual'
        className='ds-bottom-sheet__overlay'
        lockScroll
        // The sheet portals out of a row that may be clickable
        onClick={(e) => e.stopPropagation()}
      >
        <FloatingFocusManager
          context={context}
          initialFocus={prefersReducedMotion ? sheetRef : -1}
        >
          <div
            ref={(node) => {
              sheetRef.current = node
              refs.setFloating(node)
            }}
            tabIndex={-1}
            className='ds-bottom-sheet'
            aria-labelledby={titleId}
            onAnimationEnd={onAnimationEnd}
            {...getFloatingProps()}
          >
            <div className='ds-bottom-sheet__header d-flex align-items-center justify-content-between gap-2'>
              <HeadingText id={titleId} level={2} size='sm'>
                {title}
              </HeadingText>
              <IconButton
                aria-label='Close'
                variant='ghost'
                onClick={() => onOpenChange(false)}
              >
                <Icon name='close' width={20} />
              </IconButton>
            </div>
            <div className='ds-bottom-sheet__body'>{children}</div>
          </div>
        </FloatingFocusManager>
      </FloatingOverlay>
    </FloatingPortal>
  )
}

export default BottomSheet
