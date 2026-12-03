import Row from './base/grid/Row'
import { closeModal } from './modals/base/Modal'
import API from 'project/api'
import React, { FC, FormEvent, useState } from 'react'
import Utils from 'common/utils/utils'
import { useCreateSamlLoginRequestMutation } from 'common/services/useAuth'
import ErrorMessage from './ErrorMessage'
import Checkbox from './base/forms/Checkbox'
import ModalHR from './modals/ModalHR'
import Button from './base/forms/Button'
import InputGroup from './base/forms/InputGroup'

const SamlForm: FC = () => {
  const [saml, setSaml] = useState<string>(API.getCookie('saml') || '')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState(false)
  const [requestLogin, { isLoading }] = useCreateSamlLoginRequestMutation()

  const submit = (e: FormEvent) => {
    Utils.preventDefault(e)
    if (isLoading || !saml) return
    setError(false)
    requestLogin({ name: saml })
      .unwrap()
      .then((res) => {
        if (remember) {
          API.setCookie('saml', saml)
        }
        const location = res.headers?.Location
        if (location) {
          document.location.href = location
        } else {
          setError(true)
        }
      })
      .catch(() => setError(true))
  }

  return (
    <form onSubmit={submit} className='saml-form' id='pricing'>
      <div className='modal-body'>
        <InputGroup
          inputProps={{ className: 'full-width' }}
          onChange={(e: InputEvent) => setSaml(Utils.safeParseEventValue(e))}
          value={saml}
          type='text'
          title='Organisation Name'
        />
        {error && (
          <ErrorMessage error='Please check your organisation name and try again.' />
        )}
        <Row className='mt-4'>
          <Checkbox
            id='organisation'
            label='Remember this SAML organisation'
            checked={remember}
            onChange={(checked: boolean) => {
              if (!checked) {
                API.setCookie('saml', null)
              }
              setRemember(checked)
            }}
          />
        </Row>
      </div>
      <ModalHR />
      <div className='modal-footer'>
        <div className='text-right'>
          <Button onClick={closeModal} theme='secondary' className='mr-2'>
            Cancel
          </Button>
          <Button type='submit' disabled={!saml || isLoading}>
            Continue
          </Button>
        </div>
      </div>
    </form>
  )
}

export default SamlForm
