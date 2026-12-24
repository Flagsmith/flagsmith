import propTypes from 'prop-types'
import React, { PureComponent } from 'react'
import ErrorMessage from 'components/ErrorMessage'
import Panel from 'components/base/grid/Panel'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'

export default class TheComponent extends PureComponent {
  static displayName = 'TheComponent'

  static propTypes = {
    error: propTypes.string,
    isLoading: propTypes.bool,
    onChange: propTypes.func.isRequired,
    onSubmit: propTypes.func.isRequired,
    pin: propTypes.string.isRequired,
  }

  render() {
    const {
      props: { error, isLoading, onChange, onSubmit, pin },
    } = this
    return (
      <Panel icon='ion-ios-lock' title='Two-Factor Authentication'>
        <strong>Two-factor authentication code</strong>
        <form
          onSubmit={(e) => {
            Utils.preventDefault(e)
            onSubmit()
          }}
        >
          <InputGroup
            inputProps={{
              autocomplete: 'one-time-code',
              className: 'full-width',
              style: { paddingLeft: 10, textIndent: 0 },
            }}
            onChange={onChange}
            value={pin}
            type='text'
          />
          {error && <ErrorMessage error='Invalid pin code' />}
          <div className='text-right'>
            <Button type='submit' disabled={isLoading}>
              Verify Code
            </Button>
          </div>
        </form>

        <p className='faint text-center mt-4'>
          Enter the code from the two-factor app on your mobile device. If
          you've lost your device, you may enter one of your recovery codes.
        </p>
      </Panel>
    )
  }
}
