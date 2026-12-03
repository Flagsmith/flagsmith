import Input from './base/forms/Input'
import React, { CSSProperties, FC, useState } from 'react'
import Utils from 'common/utils/utils'
import Button from './base/forms/Button'
import Row from './base/grid/Row'

type TokenProps = {
  token?: string | null
  show?: boolean
  style?: CSSProperties
  // Accepted for callers but not applied, as before.
  className?: string
}

const Token: FC<TokenProps> = ({ show, style, token }) => {
  const [showToken] = useState(!!show)

  if (!token) return null
  return (
    <Row className='flex-nowrap'>
      <Input
        inputProps={{
          readOnly: true,
        }}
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
