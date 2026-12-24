import React, { Component, CSSProperties } from 'react'
import Row from './base/grid/Row'
import Button from './base/forms/Button'
import Input from './base/forms/Input'
import Utils from 'common/utils/utils'

type TokenProps = {
  token?: string
  show?: boolean
  style?: CSSProperties
}

type TokenState = {
  showToken: boolean
}

class Token extends Component<TokenProps, TokenState> {
  constructor(props: TokenProps) {
    super(props)
    this.state = {
      showToken: !!props.show,
    }
  }

  render() {
    const { token } = this.props
    if (!token) return null
    return (
      <Row className='flex-nowrap'>
        <Input
          readOnly
          value={token}
          style={this.props.style}
          className={`${
            this.state.showToken ? 'font-weight-bold' : ''
          } full-width`}
          type='password'
        />
        {this.props.show && (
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
}

export default Token
