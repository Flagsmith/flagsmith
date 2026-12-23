import React, { KeyboardEvent } from 'react'
import classNames from 'classnames'
import { themeClassNames } from 'components/base/forms/Button'

import Button from 'components/base/forms/Button'
import { TabItemProps } from './TabItem'
import TabLabel from './TabLabel'

interface TabButtonProps {
  noFocus?: boolean
  isSelected: boolean
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  onKeyDown?: (e: KeyboardEvent<HTMLButtonElement>) => void
  tabIndex?: number
  tabId: string
  panelId: string
  buttonTheme?: string
  className?: string
  child: React.ReactElement<TabItemProps>
  children: React.ReactNode
}

const TabButton = React.forwardRef<HTMLButtonElement | null, TabButtonProps>(
  (
    {
      buttonTheme,
      child,
      className,
      isSelected,
      noFocus,
      onClick,
      onKeyDown,
      panelId,
      tabId,
      tabIndex,
    },
    ref,
  ) => {
    return (
      <Button
        ref={ref}
        type='button'
        role='tab'
        aria-selected={isSelected}
        aria-controls={panelId}
        tabIndex={tabIndex}
        theme={buttonTheme as keyof typeof themeClassNames}
        data-test={child.props['data-test']}
        id={tabId}
        onClick={(e) => onClick?.(e)}
        onKeyDown={onKeyDown}
        className={classNames('btn-tab px-2', className, {
          'btn-no-focus': noFocus,
          'ms-auto': child.props.alignEnd,
          'tab-active': isSelected,
        })}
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
