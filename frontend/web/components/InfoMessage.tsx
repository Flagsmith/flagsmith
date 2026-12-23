import React, { useEffect, useState } from 'react'
import Icon, { IconName } from './icons/Icon'
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CrossIcon,
  InformationIcon,
} from './icons'
import { FC } from 'react'
import Button from './base/forms/Button'

type InfoMessageType = {
  buttonText?: string
  children?: React.ReactNode
  collapseId?: string
  icon?: IconName
  isClosable?: boolean
  title?: string
  url?: string
  close?: () => void
  defaultClosed?: boolean
}

const InfoMessage: FC<InfoMessageType> = ({
  buttonText,
  children,
  close,
  collapseId,
  defaultClosed = false,
  icon,
  isClosable,
  title = 'NOTE',
  url,
}) => {
  // Retrieve initial collapse state from localStorage
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (collapseId) {
      return JSON.parse(
        localStorage.getItem(`infoMessageCollapsed_${collapseId}`) || 'false',
      )
    }
    return defaultClosed
  })

  useEffect(() => {
    if (collapseId) {
      localStorage.setItem(
        `infoMessageCollapsed_${collapseId}`,
        JSON.stringify(isCollapsed),
      )
    }
  }, [isCollapsed, collapseId])

  const handleOpenNewWindow = () => {
    if (url) {
      window.open(url, '_blank')
    }
  }

  // Toggle collapse state
  const handleToggleCollapse = () => {
    setIsCollapsed((prevState) => !prevState)
  }

  return (
    <div className={'alert alert-info flex-1'}>
      <div className={'flex-fill flex-column gap-2'}>
        <div className='d-flex'>
          <div className='flex-fill align-items-center d-flex gap-2'>
            <div className='flex-fill'>
              <div className='d-flex gap-2 align-items-center'>
                {icon ? (
                  <Icon width={22} height={22} fill={'#0AADDF'} name={icon} />
                ) : (
                  <InformationIcon width={22} fill={'#0AADDF'} />
                )}
                <div className='title'>{title}</div>
              </div>
              {!isCollapsed && <div>{children}</div>}
            </div>
            {!isCollapsed && (
              <>
                {url && buttonText && (
                  <Button onClick={handleOpenNewWindow}>{buttonText}</Button>
                )}
              </>
            )}
            {collapseId && (
              <span
                className='ml-auto lh-1 user-select-none'
                onClick={handleToggleCollapse}
                style={{ cursor: 'pointer' }}
              >
                {isCollapsed ? (
                  <ChevronRightIcon width={16} />
                ) : (
                  <ChevronDownIcon width={16} />
                )}
              </span>
            )}
          </div>
        </div>
      </div>
      {isClosable && (
        <a onClick={close} className=' pl-2'>
          <span className={`icon close-btn`}>
            <CrossIcon width={20} />
          </span>
        </a>
      )}
    </div>
  )
}

export default InfoMessage
