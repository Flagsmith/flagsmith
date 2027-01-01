import React, { CSSProperties, FC } from 'react'
import Row from './base/grid/Row'
import Button from './base/forms/Button'
import Input from './base/forms/Input'
import Utils from 'common/utils/utils'

type TokenProps = {
  token?: string
  show?: boolean
  onCopied?: () => void
  style?: CSSProperties
}

const Token: FC<TokenProps> = ({ onCopied, show, style, token }) => {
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
          variant='outline'
          onClick={() => {
            Utils.copyToClipboard(token).then(onCopied)
          }}
        >
          Copy
        </Button>
      )}
    </Row>
  )
}

export default Token
