import React, { FC } from 'react'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'
import Utils from 'common/utils/utils'
import { BodyText, HeadingText } from 'components/base/typography'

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
    <div className='d-grid gap-4'>
      <div className='d-grid gap-1'>
        <HeadingText level={1} size='md'>
          Two-factor authentication
        </HeadingText>
        <BodyText size='sm' muted>
          Enter the 6-digit code from the authenticator app on your phone.
        </BodyText>
      </div>
      <form
        className='d-grid gap-3'
        onSubmit={(e) => {
          Utils.preventDefault(e)
          onSubmit()
        }}
      >
        <InputGroup
          noMargin
          title='Authentication code'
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
        <Button type='submit' disabled={isLoading} className='w-100'>
          Verify Code
        </Button>
      </form>
      <BodyText size='sm' muted>
        Lost your phone? Enter one of your backup codes instead.
      </BodyText>
    </div>
  )
}

export default TwoFactorPrompt
