import {
  AnimationEvent,
  FC,
  ReactNode,
  useCallback,
  useId,
  useRef,
} from 'react'
import classNames from 'classnames'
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
import {
  useExitAnimation,
  useResizeMotion,
} from 'components/base/Popover/motion'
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
  const { closing, mounted, onExitEnd } = useExitAnimation(open)
  const resizeRef = useResizeMotion()
  const setSheet = useCallback(
    (node: HTMLDivElement | null) => {
      sheetRef.current = node
      refs.setFloating(node)
      const stopResizeMotion = resizeRef(node)
      // Returning a cleanup means React never calls this with null, so
      // detach here
      return () => {
        stopResizeMotion?.()
        sheetRef.current = null
        refs.setFloating(null)
      }
    },
    [refs, resizeRef],
  )

  // The sheet takes focus, not its first item: an input there would open the
  // phone keyboard over the list. Focusing during the slide-in also cuts the
  // animation short (Safari jumps), so focus once it has finished.
  const onAnimationEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (closing) return onExitEnd(e)
    if (e.target === e.currentTarget)
      sheetRef.current?.focus({ preventScroll: true })
  }

  if (!mounted) return null

  // No animation runs with reduced motion, so the focus manager focuses on open
  const prefersReducedMotion = !!window.matchMedia?.(
    '(prefers-reduced-motion: reduce)',
  ).matches

  return (
    <FloatingPortal>
      <FloatingOverlay
        className={classNames('ds-bottom-sheet__overlay', {
          'ds-bottom-sheet__overlay--closing': closing,
        })}
        lockScroll
        // The sheet portals out of a row that may be clickable
        onClick={(e) => e.stopPropagation()}
      >
        <FloatingFocusManager
          context={context}
          initialFocus={prefersReducedMotion ? sheetRef : -1}
        >
          <div
            ref={setSheet}
            tabIndex={-1}
            className={classNames('ds-bottom-sheet', {
              'ds-bottom-sheet--closing': closing,
            })}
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
