import { FC, ReactElement, ReactNode } from 'react'
import Popover from 'components/base/Popover'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import { DropdownMenuCloseProvider } from './DropdownMenuContext'
import DropdownMenuTrigger from './DropdownMenuTrigger'
import {
  listRowsClassName,
  moveFocus,
  setTabStop,
} from 'components/base/ListRow'

export type DropdownMenuProps = {
  // Names the menu, and the default trigger
  'aria-label': string
  // Keeps its own handlers and ref
  trigger?: ReactElement
  children: ReactNode
}

const DropdownMenu: FC<DropdownMenuProps> = ({
  'aria-label': ariaLabel,
  children,
  trigger,
}) => (
  <Popover
    aria-label={ariaLabel}
    placement='bottom-end'
    role='menu'
    renderTrigger={(props) => (
      <DropdownMenuTrigger popoverProps={props}>
        {trigger ?? (
          <IconButton variant='ghost' size='small' aria-label={ariaLabel}>
            <Icon name='more-vertical' width={18} />
          </IconButton>
        )}
      </DropdownMenuTrigger>
    )}
  >
    {(close, asSheet) => (
      <DropdownMenuCloseProvider value={close}>
        <div
          ref={setTabStop}
          // On desktop the popover panel is the menu; the sheet holds one
          role={asSheet ? 'menu' : undefined}
          aria-label={asSheet ? ariaLabel : undefined}
          className={listRowsClassName(asSheet)}
          onKeyDown={moveFocus}
        >
          {children}
        </div>
      </DropdownMenuCloseProvider>
    )}
  </Popover>
)

export default DropdownMenu
