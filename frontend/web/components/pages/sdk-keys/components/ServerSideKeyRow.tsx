import React, { FC } from 'react'
import IconButton from 'components/base/IconButton'
import cn from 'classnames'
import Icon from 'components/icons/Icon'
import Token from 'components/Token'
import API from 'project/api'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import Row from 'components/base/grid/Row'
import Flex from 'components/base/grid/Flex'

type ServerSideKeyRowProps = {
  id: number
  keyValue: string
  name: string
  isDeleting: boolean
  onRemove: (id: number, name: string) => void
}

const ServerSideKeyRow: FC<ServerSideKeyRowProps> = ({
  id,
  isDeleting,
  keyValue,
  name,
  onRemove,
}) => {
  return (
    <Row
      className={cn('list-item', {
        'opacity-50 pointer-events-none': isDeleting,
      })}
    >
      <Flex className='table-column px-3 font-weight-medium'>{name}</Flex>
      <div className='table-column'>
        <Token style={{ width: 280 }} token={keyValue} />
      </div>
      <IconButton
        variant='secondary'
        size='large'
        aria-label={`Copy key ${name}`}
        onClick={() => {
          Utils.copyToClipboard(keyValue).then(() =>
            API.trackEvent(
              Constants.events.KEY_COPIED('server_side', 'sdk_keys_page'),
            ),
          )
        }}
        className='ms-2'
      >
        <Icon width={20} name='copy' />
      </IconButton>
      <div className='table-column'>
        <IconButton
          variant='secondary'
          size='large'
          aria-label={`Delete key ${name}`}
          onClick={() => onRemove(id, name)}
          id='remove-sdk-key'
        >
          <Icon width={20} name='trash-2' />
        </IconButton>
      </div>
    </Row>
  )
}

export default ServerSideKeyRow
