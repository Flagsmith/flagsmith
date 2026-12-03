import React, { FC, memo } from 'react'
import ErrorMessage from 'components/ErrorMessage'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'
import Panel from 'components/base/grid/Panel'
import Utils from 'common/utils/utils'

type TwoFactorPromptProps = {
  error?: boolean
  isLoading?: boolean
  // Callers type the event differently, as InputGroup does.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange: (event: any) => void
  onSubmit: () => void
  pin: string
}

const TwoFactorPrompt: FC<TwoFactorPromptProps> = ({
  error,
  isLoading,
  onChange,
  onSubmit,
  pin,
}) => (
  <Panel title='Two-Factor Authentication'>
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
      Enter the code from the two-factor app on your mobile device. If you've
      lost your device, you may enter one of your recovery codes.
    </p>
  </Panel>
)

TwoFactorPrompt.displayName = 'TwoFactorPrompt'

export default memo(TwoFactorPrompt)
