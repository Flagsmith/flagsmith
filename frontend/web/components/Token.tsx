import React, { CSSProperties, FC, useState } from 'react'
import Row from './base/grid/Row'
import Button from './base/forms/Button'
import Input from './base/forms/Input'
import Utils from 'common/utils/utils'

type TokenProps = {
  token?: string
  show?: boolean
  style?: CSSProperties
}

const Token: FC<TokenProps> = ({ show, style, token }) => {
  // Read once on mount, as before
  const [showToken] = useState(!!show)
  if (!token) return null
  return (
    <Row className='flex-nowrap'>
      <Input
        readOnly
        value={token}
        style={style}
        className={`${showToken ? 'font-weight-bold' : ''} full-width`}
        type='password'
      />
      {show && (
        <Button
          theme='outline'
          className='ml-2'
          onClick={() => {
            Utils.copyToClipboard(token)
          }}
        >
          Copy
        </Button>
      )}
    </Row>
  )
}

export default Token
