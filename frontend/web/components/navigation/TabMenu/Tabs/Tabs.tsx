import React, {
  isValidElement,
  ReactElement,
  ReactNode,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import ModalHR from 'components/modals/ModalHR'
import Utils from 'common/utils/utils'
import { useHistory } from 'react-router-dom'
import TabButton from 'components/navigation/TabMenu/TabButton'
import { TabItemProps } from 'components/navigation/TabMenu/TabItem'
import TabLabel from 'components/navigation/TabMenu/TabLabel'

import classNames from 'classnames'
import DropdownMenu, { DropdownMenuItem } from 'components/base/DropdownMenu'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import { useOverflowVisibleCount } from 'common/hooks/useOverflowVisibleCount'
import { useBreakpoint } from 'common/hooks/useBreakpoint'
import { useTabScroller } from 'components/navigation/TabMenu/useTabScroller'
import {
  getTabId,
  getTabPanelId,
  toTabParam,
} from 'components/navigation/TabMenu/tabIds'
import { useRovingSelection } from 'common/hooks/useRovingSelection'
import './Tabs.scss'

// Room for the "More tabs" button, with some spare
const OVERFLOW_BUTTON_WIDTH = 48

interface TabsProps {
  children: ReactNode | ReactNode[]
  onChange?: (index: number) => void
  theme?: 'tab' | 'pill'
  uncontrolled?: boolean
  value?: number
  className?: string
  urlParam?: string
  hideNavOnSingleTab?: boolean
  buttonTheme?: string
  noFocus?: boolean
  isRoles?: boolean
  history?: any
  overflowX?: boolean
  cta?: ReactNode
  // Names the tab list for screen readers, e.g. "Feature settings"
  'aria-label'?: string
}

const Tabs: React.FC<TabsProps> = ({
  'aria-label': ariaLabel,
  buttonTheme,
  children,
  className = '',
  cta,
  hideNavOnSingleTab,
  history,
  isRoles,
  noFocus,
  onChange,
  theme = 'tab',
  uncontrolled = false,
  urlParam,
  value: propValue = 0,
}) => {
  const tabChildren = (Array.isArray(children) ? children : [children]).filter(
    (child): child is ReactElement<TabItemProps> => isValidElement(child),
  )
  const [internalValue, setInternalValue] = useState(0)
  const routerHistory = useHistory() || history

  const isPhone = useBreakpoint('isPhone')
  // Phones scroll the tabs sideways instead of hiding some behind a menu
  const scrollTabs = isPhone && theme === 'tab'
  const disableOverflow = theme === 'pill' || scrollTabs
  let value = uncontrolled ? internalValue : propValue
  if (urlParam) {
    const tabParam = Utils.fromParam()[urlParam]
    if (tabParam) {
      const idx = tabChildren.findIndex(
        (v) =>
          toTabParam(String(v?.props?.tabLabelString || v?.props?.tabLabel)) ===
          tabParam,
      )
      if (idx !== -1) value = idx
    }
  }

  const hideNav = tabChildren.length === 1 && hideNavOnSingleTab

  const outerContainerRef = useRef<HTMLDivElement>(null)
  const itemsContainerRef = useRef<HTMLDivElement>(null)

  const { isMeasuring, visibleCount } = useOverflowVisibleCount({
    extraWidth: OVERFLOW_BUTTON_WIDTH,
    force: false,
    itemCount: tabChildren.length,
    itemsContainerRef,
    outerContainerRef,
  })

  useTabScroller(itemsContainerRef, scrollTabs, value)

  const visible = useMemo(
    // Disable overflow for pill tabs
    () => (disableOverflow ? tabChildren : tabChildren.slice(0, visibleCount)),
    [tabChildren, visibleCount, disableOverflow],
  )
  const overflow = useMemo(
    () => (disableOverflow ? [] : tabChildren.slice(visibleCount)),
    [tabChildren, visibleCount, disableOverflow],
  )
  // Growing tabs would shrink to fit instead of scrolling, and would leave no
  // room to push a tab to the end
  const hasEndTab = tabChildren.some((child) => child.props.alignEnd)
  const canGrow =
    !scrollTabs &&
    !hasEndTab &&
    !isMeasuring &&
    visibleCount === tabChildren.length
  const hasOverflow = overflow.length > 0 && !isMeasuring
  const tabLabelOf = (child: ReactElement<TabItemProps>) =>
    String(child.props.tabLabelString || child.props.tabLabel)

  const handleChange = useCallback(
    (tabLabel: string, i: number) => {
      if (urlParam) {
        const searchParams = new URLSearchParams(window.location.search)
        searchParams.set(urlParam, toTabParam(tabLabel))
        routerHistory?.replace({
          pathname: window.location.pathname,
          search: searchParams.toString(),
        })
      } else if (uncontrolled) {
        setInternalValue(i)
      }
      onChange?.(i)
    },
    [onChange, routerHistory, uncontrolled, urlParam],
  )

  const baseId = useId()
  const tabIds = tabChildren.map((child, i) =>
    getTabId(baseId, i, child.props.id),
  )
  const shownTabs = isMeasuring ? tabChildren : visible
  // Tabs in the "More tabs" menu are menu items, not part of the tab list
  const { getItemProps } = useRovingSelection({
    ids: tabIds.slice(0, shownTabs.length),
    onSelect: (id) => {
      const i = tabIds.indexOf(id)
      handleChange(tabLabelOf(tabChildren[i]), i)
    },
    orientation: 'horizontal',
    selectedId: isMeasuring ? null : tabIds[value] ?? null,
  })

  return (
    <div className={`tabs ${className}`}>
      <div
        ref={outerContainerRef}
        className={`${
          hideNav ? '' : 'tabs-nav'
        } ${theme} justify-content-between gap-4 d-flex align-items-center ${className}`}
      >
        <div
          ref={itemsContainerRef}
          role='tablist'
          aria-label={ariaLabel}
          className={classNames('d-flex align-items-center flex-1 gap-2', {
            'opacity-0': isMeasuring,
            'tabs-nav__scroller': scrollTabs,
          })}
        >
          {shownTabs.map((child, i) => {
            const isSelected = !isMeasuring && value === i
            return (
              <TabButton
                key={`button-${i}`}
                {...getItemProps(tabIds[i])}
                tabId={tabIds[i]}
                panelId={getTabPanelId(tabIds[i])}
                isSelected={isSelected}
                className={canGrow ? 'tab-nav-full' : ''}
                noFocus={noFocus}
                onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                  e.stopPropagation()
                  e.preventDefault()
                  handleChange(tabLabelOf(child), i)
                }}
                child={child}
                buttonTheme={buttonTheme}
              >
                {child.props.tabLabel}
              </TabButton>
            )
          })}
        </div>
        {hasOverflow && (
          <DropdownMenu
            aria-label='More tabs'
            trigger={
              <IconButton
                className='ms-2 flex-shrink-0'
                variant='secondary'
                size='small'
                aria-label='More tabs'
              >
                <Icon name='more-vertical' width={18} />
              </IconButton>
            }
          >
            {overflow.map((child) => {
              const i = tabChildren.indexOf(child)
              return (
                <DropdownMenuItem
                  key={`menu-${i}`}
                  selected={value === i}
                  onSelect={() => handleChange(tabLabelOf(child), i)}
                >
                  <TabLabel
                    tabLabel={child.props.tabLabel}
                    isDirty={child.props.isDirty}
                  />
                </DropdownMenuItem>
              )
            })}
          </DropdownMenu>
        )}
        {cta && <div className='flex-shrink-0'>{cta}</div>}
      </div>
      {theme === 'tab' && !hideNav && <ModalHR className='tab-nav-hr' />}
      <div className='tabs-content'>
        {tabChildren.map((child, i) => {
          const isSelected = value === i
          const isTabShown = i < shownTabs.length
          return (
            <div
              key={`content-${i}`}
              role='tabpanel'
              id={getTabPanelId(tabIds[i])}
              // A tab in the "More tabs" menu has no element to point at
              aria-labelledby={isTabShown ? tabIds[i] : undefined}
              aria-label={isTabShown ? undefined : child.props.tabLabelString}
              className={`tab-item ${isSelected ? ' tab-active' : ''} ${
                isRoles && 'p-0'
              } ${child.props.className || ''}`}
            >
              {child}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default Tabs
