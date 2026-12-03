import Loader from 'components/Loader'
import Button from 'components/base/forms/Button'
import API from 'project/api'
import { toast } from 'project/toast'
import { useSession } from 'common/account/useSession'
import React, { FC, FormEvent, useEffect, useState } from 'react'
import { useHistory, useParams } from 'react-router-dom'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import ErrorMessage from 'components/ErrorMessage'
import InputGroup from 'components/base/forms/InputGroup'
import { useAccount } from 'common/hooks/useAccount'

// The API returns field errors as `{ new_password: [...] }`.
const fieldError = (
  error: unknown,
  field: string,
): string | string[] | undefined => {
  if (!error || typeof error !== 'object') return undefined
  const value: unknown = Object.entries(error).find(
    ([key]) => key === field,
  )?.[1]
  if (typeof value === 'string') return value
  if (Array.isArray(value) && value.every((v) => typeof v === 'string'))
    return value
  return undefined
}

const PasswordResetPage: FC = () => {
  const { resetPassword } = useSession()
  const { token, uid } = useParams<{ token: string; uid: string }>()
  const history = useHistory()
  const { error, status } = useAccount()
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const isValid = !!password && password === password2

  useEffect(() => {
    API.trackPage(Constants.pages.RESET_PASSWORD)
  }, [])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!isValid) return
    if (await resetPassword(uid, token, password, password2)) {
      history.replace('/login')
      toast('Your password has been reset')
    }
  }

  return (
    <div className='app-container'>
      <div className='card signup-form container px-4 py-4'>
        <h3>Reset Password</h3>

        {status === 'saving' ? (
          <div className='centered-container'>
            <Loader />
          </div>
        ) : (
          <form onSubmit={save} id='details'>
            <InputGroup
              inputProps={{
                className: 'full-width',
                error: fieldError(error, 'new_password'),
                name: 'new-password',
              }}
              title='New Password'
              onChange={(e: InputEvent) =>
                setPassword(Utils.safeParseEventValue(e))
              }
              className='input-default full-width mt-4'
              placeholder='New Password'
              type='password'
              id='password1'
            />
            <InputGroup
              inputProps={{
                className: 'full-width',
                error: fieldError(error, 'new_password2'),
                name: 'new-password2',
              }}
              title='Confirm New Password'
              onChange={(e: InputEvent) =>
                setPassword2(Utils.safeParseEventValue(e))
              }
              className='input-default full-width'
              placeholder='Confirm New Password'
              type='password'
              id='password2'
            />
            <div className='text-right'>
              <Button type='submit' disabled={!isValid}>
                Set password
              </Button>
            </div>
          </form>
        )}
        <div>
          {error ? (
            <div>
              <h3 className='pt-5'>Oops</h3>
              <ErrorMessage error='We could not reset your password with the details provided, please try again.' />
            </div>
          ) : (
            <div />
          )}
        </div>
      </div>
    </div>
  )
}

export default PasswordResetPage
