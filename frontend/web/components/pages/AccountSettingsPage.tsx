import Utils from 'common/utils/utils'
import Row from 'components/base/grid/Row'
import {
  closeModal,
  openConfirm,
  openModal,
} from 'components/modals/base/Modal'
import { toast } from 'project/toast'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import { useSession } from 'common/account/useSession'
import { needsForcedTwoFactor, useAccount } from 'common/hooks/useAccount'
import React, { FC, useEffect, useState } from 'react'
import Button from 'components/base/forms/Button'
import ErrorMessage from 'components/ErrorMessage'
// @ts-ignore
import {
  useDeleteAuthTokenMutation,
  useUpdatePasswordMutation,
} from 'common/services/useAuth'
import ConfigProvider from 'common/providers/ConfigProvider'
import TwoFactor from 'components/TwoFactor'
import Token from 'components/Token'
import Tabs from 'components/navigation/TabMenu/Tabs'
import TabItem from 'components/navigation/TabMenu/TabItem'
import JSONReference from 'components/JSONReference'
import { updateAccount } from 'common/services/useAccount'
import ChangeEmailAddress from 'components/modals/ChangeEmailAddress'
import ConfirmDeleteAccount from 'components/modals/ConfirmDeleteAccount'
import PageTitle from 'components/PageTitle'
import InfoMessage from 'components/InfoMessage'
import Setting from 'components/Setting'
import { useCurrentUser } from 'common/hooks/useCurrentUser'
import DarkModeSwitch from 'components/DarkModeSwitch'
import SettingTitle from 'components/SettingTitle'
import InputGroup from 'components/base/forms/InputGroup'
// @ts-ignore
import { PASSWORD_CHANGED_SESSION_KEY } from 'common/constants'
import flagsmith from '@flagsmith/flagsmith'
import { AuthType } from 'common/types/responses'

const AccountSettingsPage: FC = () => {
  const dispatch = useAppDispatch()
  const { logout } = useSession()
  const account = useAccount()
  const [deleteAuthToken] = useDeleteAuthTokenMutation()
  const [updatePassword] = useUpdatePasswordMutation()
  const user = useCurrentUser()
  const [firstName, setFirstName] = useState<string>(user?.first_name || '')
  const [lastName, setLastName] = useState<string>(user?.last_name || '')
  const [email, setEmail] = useState<string>(user?.email || '')
  const [authType, setAuthType] = useState<AuthType | undefined>(
    user?.auth_type,
  )
  const [organisations, setOrganisations] = useState<any[]>(
    user?.organisations || [],
  )
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword1, setNewPassword1] = useState('')
  const [newPassword2, setNewPassword2] = useState('')

  useEffect(() => {
    if (!user) return
    setFirstName(user.first_name || '')
    setLastName(user.last_name || '')
    setEmail(user.email || '')
    setAuthType(user.auth_type)
    setOrganisations(user.organisations || [])
  }, [
    user,
    user?.first_name,
    user?.last_name,
    user?.email,
    user?.auth_type,
    user?.organisations,
  ])

  const save = (e: React.FormEvent<HTMLFormElement>) => {
    Utils.preventDefault(e)
    if (isSaving || !firstName || !lastName || !user) {
      return
    }
    setIsSaving(true)
    updateAccount(
      { dispatch },
      {
        ...user,
        email,
        first_name: firstName,
        last_name: lastName,
      },
    ).then((res: any) => {
      setIsSaving(false)
      if (res.error) {
        setError(
          'There was an error setting your account, please check your details',
        )
      } else {
        toast('Your account has been updated')
      }
    })
  }

  const confirmDeleteAccount = () => {
    openModal(
      'Are you sure?',
      <ConfirmDeleteAccount
        lastUserOrganisations={lastUserOrganisations}
        email={email}
        auth_type={authType}
      />,
      'p-0',
    )
  }

  const invalidateToken = () => {
    openConfirm({
      body: (
        <div>
          Invalidating your token will generate a new token to use with our API,{' '}
          <span className='text-default font-weight-medium'>
            your current token will no longer work
          </span>
          . Performing this action will also log you out, are you sure you wish
          to do this?
        </div>
      ),
      destructive: true,
      onYes: () => {
        deleteAuthToken()
          .unwrap()
          .then(() => {
            logout()
          })
      },
      title: 'Invalidate Token',
      yesText: 'Confirm',
    })
  }

  const savePassword = (e: React.FormEvent<HTMLFormElement>) => {
    Utils.preventDefault(e)
    if (
      !currentPassword ||
      !newPassword1 ||
      !newPassword2 ||
      newPassword2 !== newPassword1
    ) {
      return
    }
    openConfirm({
      body: (
        <div>
          Changing your password will{' '}
          <span className='text-default font-weight-medium'>
            log you out on all devices
          </span>
          , including this one.
          <br />
          <br />
          It will also{' '}
          <span className='text-default font-weight-medium'>
            revoke your API token
          </span>{' '}
          in the API Keys tab, so anything using it will stop working.
          <br />
          <br />
          Log in again with your new password, then copy your new token from the
          API Keys tab.
        </div>
      ),
      onYes: () => {
        setIsSaving(true)
        setPasswordError(null)
        updatePassword({
          current_password: currentPassword,
          new_password: newPassword1,
          re_new_password: newPassword2,
        })
          .unwrap()
          .then(() => {
            setIsSaving(false)
            // Changing the password revokes the auth token on every device,
            // including this one, so log out to show the login page.
            sessionStorage.setItem(PASSWORD_CHANGED_SESSION_KEY, 'true')
            logout()
          })
          .catch(() => {
            setIsSaving(false)
            setPasswordError(
              'There was an error setting your password, please check your details.',
            )
          })
      },
      title: 'Change Password',
      yesText: 'Change password',
    })
  }

  const forced2Factor = needsForcedTwoFactor(account)
  const lastUserOrganisations =
    organisations.length >= 1
      ? organisations?.filter((o: any) => o?.num_seats == 1)
      : []

  if (forced2Factor) {
    return (
      <div className='app-container container'>
        <h3>Two-Factor Authentication</h3>
        <p>
          One of your organisations has enfoced Two-Factor Authentication,
          please enable it to continue.
        </p>
        <TwoFactor isLoginPage={true} />
      </div>
    )
  }

  return (
    <div className='app-container container'>
      <PageTitle
        cta={
          <Button id='logout-link' theme='secondary' onClick={logout}>
            Log Out
          </Button>
        }
        title={'Account Settings'}
      />
      <Tabs uncontrolled className='mt-0'>
        <TabItem tabLabel='General'>
          <div className='mt-4 col-md-8'>
            <SettingTitle>Account Information</SettingTitle>
            <JSONReference showNamesButton title={'User'} json={user} />
            <form className='mb-0' onSubmit={save}>
              {!['LDAP', 'SAML'].includes(user?.auth_type ?? '') && (
                <div>
                  <InputGroup
                    className='mt-2'
                    title='Email Address'
                    data-test='firstName'
                    inputProps={{
                      className: 'full-width',
                      name: 'groupName',
                      readOnly: true,
                    }}
                    value={email}
                    type='text'
                  />
                  <div className='text-right'>
                    <Button
                      onClick={() =>
                        openModal(
                          'Change Email Address',
                          <ChangeEmailAddress
                            onComplete={() => {
                              closeModal()
                              logout()
                            }}
                          />,
                          'p-0',
                        )
                      }
                      id='change-email-button'
                      data-test='change-email-button'
                      type='button'
                    >
                      Change Email Address
                    </Button>
                  </div>
                </div>
              )}
              <InputGroup
                className='mt-2'
                title='First Name'
                data-test='firstName'
                inputProps={{
                  className: 'full-width',
                  name: 'groupName',
                }}
                value={firstName}
                onChange={(e: any) =>
                  setFirstName(Utils.safeParseEventValue(e))
                }
                isValid={firstName && firstName.length}
                type='text'
              />
              <InputGroup
                className='mb-5'
                title='Last Name'
                data-test='lastName'
                inputProps={{
                  className: 'full-width',
                  name: 'groupName',
                }}
                value={lastName}
                onChange={(e: any) => setLastName(Utils.safeParseEventValue(e))}
                isValid={lastName && lastName.length}
                type='text'
              />
              {error && <ErrorMessage error={error} />}
              <div className='text-right'>
                <Button
                  type='submit'
                  disabled={isSaving || !firstName || !lastName}
                >
                  Save Details
                </Button>
              </div>
            </form>
            <SettingTitle>Appearance</SettingTitle>
            <DarkModeSwitch />
            <SettingTitle>Developer</SettingTitle>
            <Setting
              onChange={(v: boolean) => {
                flagsmith.setTrait('json_inspect', v).then(() => {
                  toast('Updated JSON References setting')
                })
              }}
              checked={!!flagsmith.getTrait('json_inspect')}
              title={'Show JSON References'}
              description={`Enabling this will allow you to inspect the JSON of entities such as features within the platform.`}
            />
            <SettingTitle danger>Delete Account</SettingTitle>
            <Row className='' space>
              <div className='pl-0'>
                <p className='fs-small lh-sm mb-0'>
                  Your account data will be permanently deleted.
                </p>
              </div>
              <Button
                id='delete-user-btn'
                data-test='delete-user-btn'
                onClick={confirmDeleteAccount}
                theme='danger'
              >
                Delete Account
              </Button>
            </Row>
          </div>
        </TabItem>

        <TabItem tabLabel='API Keys'>
          <div className='mt-6'>
            <div className='col-md-6'>
              <h5>Manage API Keys</h5>
              <InfoMessage>
                <p>
                  You can use this token to securely integrate with the private
                  endpoints of our{' '}
                  <Button
                    theme='text'
                    href='https://docs.flagsmith.com/clients/rest#private-api-endpoints'
                    target='_blank'
                    className='fw-normal'
                  >
                    RESTful API
                  </Button>
                  .
                </p>
                <p>
                  This key should <strong>not</strong> be used directly with our
                  SDKs. To configure the Flagsmith SDK, go to the Environment
                  settings page and copy the Environment key from there.
                </p>
              </InfoMessage>
              <p className='fs-small lh-sm'></p>
            </div>
            <div className='col-md-6'>
              <Token className='full-width' token={account.token} />
              <div className='text-right'>
                <Button
                  onClick={invalidateToken}
                  className='btn btn-danger  mt-5'
                  theme='secondary'
                >
                  Invalidate
                </Button>
              </div>
            </div>
          </div>
        </TabItem>
        <TabItem tabLabel='Security'>
          <div className='mt-4'>
            {user?.auth_type === 'EMAIL' && (
              <div className='col-md-6'>
                <h5 className='mb-5'>Change password</h5>
                <form className='mb-0' onSubmit={savePassword}>
                  <InputGroup
                    title='Current Password'
                    data-test='currentPassword'
                    inputProps={{
                      className: 'full-width',
                      name: 'groupName',
                    }}
                    value={currentPassword}
                    onChange={(e: any) =>
                      setCurrentPassword(Utils.safeParseEventValue(e))
                    }
                    isValid={currentPassword && currentPassword.length}
                    type='password'
                  />
                  <InputGroup
                    className='mt-4'
                    title='New Password'
                    data-test='newPassword'
                    inputProps={{
                      className: 'full-width',
                      name: 'groupName',
                    }}
                    value={newPassword1}
                    onChange={(e: any) =>
                      setNewPassword1(Utils.safeParseEventValue(e))
                    }
                    isValid={newPassword1 && newPassword1.length}
                    type='password'
                  />
                  <InputGroup
                    className='mt-4'
                    title='Confirm New Password'
                    data-test='newPassword'
                    inputProps={{
                      className: 'full-width',
                      name: 'groupName',
                    }}
                    value={newPassword2}
                    onChange={(e: any) =>
                      setNewPassword2(Utils.safeParseEventValue(e))
                    }
                    isValid={newPassword2 && newPassword2.length}
                    type='password'
                  />
                  {passwordError && <ErrorMessage error={passwordError} />}
                  <div className='text-right mt-5'>
                    <Button
                      type='submit'
                      disabled={
                        isSaving ||
                        !newPassword2 ||
                        !newPassword1 ||
                        !currentPassword ||
                        newPassword1 !== newPassword2
                      }
                    >
                      Save Password
                    </Button>
                  </div>
                </form>
              </div>
            )}
            <hr className='py-0 my-4' />
            <div className='col-md-6 col-sm-12'>
              <Setting component={<TwoFactor />} feature='2FA' />
            </div>
          </div>
        </TabItem>
      </Tabs>
    </div>
  )
}

export default ConfigProvider(AccountSettingsPage)
