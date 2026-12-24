import React, { FC } from 'react'
import Panel from 'components/base/grid/Panel'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'
import Utils from 'common/utils/utils'
import { BodyText } from 'components/base/typography'

type TwoFactorPromptProps = {
  error?: boolean
  isLoading?: boolean
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onSubmit: () => void
  pin: string
}

const TwoFactorPrompt: FC<TwoFactorPromptProps> = ({
  error,
  isLoading,
  onChange,
  onSubmit,
  pin,
}) => {
  return (
    <Panel title='Two-Factor Authentication'>
      <form
        className='d-grid gap-3'
        onSubmit={(e) => {
          Utils.preventDefault(e)
          onSubmit()
        }}
      >
        <InputGroup
          noMargin
          title='Two-factor authentication code'
          inputProps={{
            autocomplete: 'one-time-code',
            className: 'full-width',
            error: error ? 'Invalid pin code' : undefined,
            style: { paddingLeft: 10, textIndent: 0 },
          }}
          isValid={!error}
          onChange={onChange}
          value={pin}
          type='text'
        />
        <div className='text-end'>
          <Button type='submit' disabled={isLoading}>
            Verify Code
          </Button>
        </div>
      </form>
      <BodyText size='xs' muted className='text-center mt-4'>
        Enter the code from the two-factor app on your mobile device. If you've
        lost your device, you may enter one of your recovery codes.
      </BodyText>
    </Panel>
  )
}

export default TwoFactorPrompt
