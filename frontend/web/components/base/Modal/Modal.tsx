import { FC, ReactNode, useId } from 'react'
import cn from 'classnames'
import {
  FloatingFocusManager,
  FloatingOverlay,
  FloatingPortal,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from '@floating-ui/react'
import IconButton from 'components/base/IconButton'
import BottomSheet from 'components/base/Popover/BottomSheet'
import showInTopLayer from 'components/base/Popover/showInTopLayer'
import { BodyText, HeadingText } from 'components/base/typography'
import Icon from 'components/icons/Icon'
import { useBreakpoint } from 'common/hooks/useBreakpoint'
import './Modal.scss'

export type ModalSize = 'sm' | 'md' | 'lg'

export type ModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  // sm 400 for confirmations, md 560 for most forms, lg 720 for wide content
  size?: ModalSize
  // Actions, kept in view while the body scrolls. Phones stack them.
  footer?: ReactNode
  children?: ReactNode
}

// A dialog for one focused task. Centred from md up, a bottom sheet on phones.
// Shown in the browser's top layer like Popover and BottomSheet, so a Select
// inside opens above it and no z-index is needed.
const Modal: FC<ModalProps> = ({
  children,
  description,
  footer,
  onOpenChange,
  open,
  size = 'md',
  title,
}) => {
  const isPhone = useBreakpoint('isPhone')
  const titleId = useId()
  const descriptionId = useId()
  const { context, refs } = useFloating({ onOpenChange, open })
  const { getFloatingProps } = useInteractions([
    useDismiss(context, { outsidePressEvent: 'mousedown' }),
    useRole(context, { role: 'dialog' }),
  ])

  if (isPhone) {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange} title={title}>
        <div className='ds-modal__sheet-body'>
          {description && <BodyText muted>{description}</BodyText>}
          {children}
          {footer && <div className='ds-modal__footer--stacked'>{footer}</div>}
        </div>
      </BottomSheet>
    )
  }

  if (!open) return null

  return (
    <FloatingPortal>
      <FloatingOverlay
        ref={showInTopLayer}
        popover='manual'
        className='ds-modal__overlay'
        lockScroll
        // The modal portals out of rows that may be clickable
        onClick={(e) => e.stopPropagation()}
      >
        <FloatingFocusManager context={context} modal>
          <div
            ref={refs.setFloating}
            className={cn('ds-modal', `ds-modal--${size}`)}
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            {...getFloatingProps()}
          >
            <div className='ds-modal__header'>
              <div className='ds-modal__heading'>
                <HeadingText id={titleId} level={2} size='md'>
                  {title}
                </HeadingText>
                {description && (
                  <BodyText id={descriptionId} muted>
                    {description}
                  </BodyText>
                )}
              </div>
              <IconButton
                aria-label='Close'
                variant='ghost'
                onClick={() => onOpenChange(false)}
              >
                <Icon name='close' width={20} />
              </IconButton>
            </div>
            {children && <div className='ds-modal__body'>{children}</div>}
            {footer && <div className='ds-modal__footer'>{footer}</div>}
          </div>
        </FloatingFocusManager>
      </FloatingOverlay>
    </FloatingPortal>
  )
}

export default Modal
