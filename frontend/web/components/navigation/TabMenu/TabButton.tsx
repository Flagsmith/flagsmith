import React from 'react'
import Button, { ButtonVariant } from 'components/base/forms/Button'
import { TabItemProps } from './TabItem'
import TabLabel from './TabLabel'

interface TabButtonProps {
  noFocus?: boolean
  isSelected: boolean
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  buttonVariant?: ButtonVariant
  className?: string
  child: React.ReactElement<TabItemProps>
  children: React.ReactNode
}

const TabButton = React.forwardRef<HTMLButtonElement | null, TabButtonProps>(
  ({ buttonVariant, child, className, isSelected, noFocus, onClick }, ref) => {
    return (
      <Button
        ref={ref as React.RefObject<HTMLButtonElement>}
        type='button'
        variant={buttonVariant}
        data-test={child.props['data-test']}
        id={child.props.id}
        onClick={(e) => onClick?.(e)}
        className={`btn-tab px-2 ${noFocus ? 'btn-no-focus' : ''} ${
          isSelected ? ' tab-active' : ''
        } ${className}`}
      >
        <span className='btn-tab__label'>
          <TabLabel
            tabLabel={child.props.tabLabel}
            isDirty={child.props.isDirty}
          />
        </span>
      </Button>
    )
  },
)

export default TabButton
