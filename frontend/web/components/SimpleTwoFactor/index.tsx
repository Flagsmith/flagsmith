import React, { FC } from 'react'
import QRCode from 'qrcode.react'
import Row from 'components/base/grid/Row'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'
import { BodyText } from 'components/base/typography'

type TwoFactorSetupProps = {
  activationCode?: string
  activationQR?: string
  backupCodes?: string[]
  error?: string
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
    <div>
      {!hasEnabled && (
        <div>
          <div className='text-center'>
            <Button disabled={isLoading} onClick={onEnable} theme='secondary'>
              Enable Two-Factor Authentication
            </Button>
          </div>
        </div>
      )}
      {hasEnabled && !hasConfirmed && (
        <div>
          <Row
            style={{ flexWrap: 'nowrap', width: 'fit-content' }}
            className='panel--grey p-2'
          >
            <div className='mr-3'>
              {activationQR && (
                <QRCode renderAs='svg' size={171} value={activationQR} />
              )}
            </div>
            <div className='ml-2 '>
              <BodyText weight='semibold' className='mb-1'>
                Can't scan the code?
              </BodyText>
              <BodyText size='sm'>
                To add the entry manually, provide the following details to the
                application on your phone. Key:{' '}
                <BodyText inline size='sm' weight='semibold'>
                  {activationCode}
                </BodyText>
              </BodyText>
            </div>
          </Row>
          <div>
            <InputGroup
              className='mb-2 mt-3'
              inputProps={{
                className: 'full-width',
                error: error && 'Invalid code',
              }}
              onChange={onChange}
              value={pin}
              type='text'
              title='Pin code'
              isValid={!error}
            />
            <div className='text-right mt-4'>
              <Button
                disabled={isLoading}
                onClick={onRegister}
                theme='secondary'
              >
                Register with two-factor app
              </Button>
            </div>
          </div>
        </div>
      )}

      {hasConfirmed && (
        <div>
          <BodyText weight='semibold'>Two Factor has been enabled</BodyText>
          <div className='text-right'>
            <Button disabled={isLoading} onClick={onDisable} theme='secondary'>
              Disable two-factor
            </Button>
          </div>
          {backupCodes && (
            <div>
              Should you ever lose your phone or access to your one time
              password secret, each of these recovery codes can be used one time
              each to regain access to your account. Please save them in a safe
              place, or you will lose access to your account.
              <ul>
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
    </div>
  )
}

export default TwoFactorSetup
