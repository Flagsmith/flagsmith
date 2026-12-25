import React, { CSSProperties, FC } from 'react'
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
  if (!token) return null
  return (
    <Row className='flex-nowrap gap-2'>
      <Input
        readOnly
        value={token}
        style={style}
        className='full-width'
        type='password'
      />
      {show && (
        <Button
          theme='outline'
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
