import React, { FC } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import Row from 'components/base/grid/Row'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'
import { BodyText } from 'components/base/typography'

type TwoFactorSetupProps = {
  activationCode?: string
  activationQR?: string
  backupCodes?: string[]
  error?: boolean
  hasConfirmed: boolean
  hasEnabled: boolean
  isLoading: boolean
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onDisable: () => void
  onEnable: () => void
  onRegister: () => void
  pin?: string
}

const TwoFactorSetup: FC<TwoFactorSetupProps> = ({
  activationCode,
  activationQR,
  backupCodes,
  error,
  hasConfirmed,
  hasEnabled,
  isLoading,
  onChange,
  onDisable,
  onEnable,
  onRegister,
  pin,
}) => {
  return (
    <>
      {!hasEnabled && (
        <div className='text-center'>
          <Button disabled={isLoading} onClick={onEnable} theme='secondary'>
            Enable Two-Factor Authentication
          </Button>
        </div>
      )}
      {hasEnabled && !hasConfirmed && (
        <div className='d-grid gap-4'>
          <Row
            className='flex-nowrap gap-4 panel--grey p-2'
            style={{ width: 'fit-content' }}
          >
            {activationQR && (
              <QRCodeSVG
                className='flex-shrink-0'
                size={171}
                value={activationQR}
              />
            )}
            <div className='d-grid gap-1'>
              <BodyText weight='semibold'>Can't scan the code?</BodyText>
              <BodyText size='sm'>
                To add the entry manually, provide the following details to the
                application on your phone. Key:{' '}
                <BodyText inline size='sm' weight='semibold'>
                  {activationCode}
                </BodyText>
              </BodyText>
            </div>
          </Row>
          <InputGroup
            noMargin
            inputProps={{
              className: 'full-width',
              error: error ? 'Invalid code' : undefined,
            }}
            onChange={onChange}
            value={pin}
            type='text'
            title='Pin code'
            isValid={!error}
          />
          <div className='text-end'>
            <Button disabled={isLoading} onClick={onRegister} theme='secondary'>
              Register with two-factor app
            </Button>
          </div>
        </div>
      )}
      {hasConfirmed && (
        <div className='d-grid gap-3'>
          <BodyText weight='semibold'>Two Factor has been enabled</BodyText>
          <div className='text-end'>
            <Button disabled={isLoading} onClick={onDisable} theme='secondary'>
              Disable two-factor
            </Button>
          </div>
          {backupCodes && (
            <div>
              <BodyText>
                Should you ever lose your phone or access to your one time
                password secret, each of these recovery codes can be used one
                time each to regain access to your account. Please save them in
                a safe place, or you will lose access to your account.
              </BodyText>
              <ul aria-label='Backup codes'>
                {backupCodes.map((code) => (
                  <li key={code}>
                    <BodyText inline weight='semibold'>
                      {code}
                    </BodyText>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  )
}

export default TwoFactorSetup
