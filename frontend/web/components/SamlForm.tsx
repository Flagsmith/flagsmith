import React, { FC, FormEvent, useState } from 'react'
import Utils from 'common/utils/utils'
import API from 'project/api'
import { useCreateSamlLoginRequestMutation } from 'common/services/useSamlLogin'
import Banner from './base/Banner'
import Button from './base/forms/Button'
import Checkbox from './base/forms/Checkbox'
import InputGroup from './base/forms/InputGroup'
import Row from './base/grid/Row'
import ModalHR from './modals/ModalHR'

const SamlForm: FC = () => {
  const [organisation, setOrganisation] = useState(API.getCookie('saml') ?? '')
  const [remember, setRemember] = useState(true)
  const [noRedirect, setNoRedirect] = useState(false)
  const [requestLogin, { isError, isLoading }] =
    useCreateSamlLoginRequestMutation()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (isLoading || !organisation) return
    setNoRedirect(false)
    requestLogin({ organisation })
      .unwrap()
      .then((res) => {
        if (remember) {
          API.setCookie('saml', organisation)
        }
        const location = res.headers?.Location
        if (location) {
          document.location.href = location
        } else {
          setNoRedirect(true)
        }
      })
      .catch(() => undefined)
  }

  return (
    <form onSubmit={submit} className='saml-form' id='pricing'>
      <div className='modal-body'>
        <InputGroup
          inputProps={{ className: 'full-width' }}
          onChange={(e: InputEvent) =>
            setOrganisation(Utils.safeParseEventValue(e))
          }
          value={organisation}
          type='text'
          title='Organisation Name'
        />
        {(isError || noRedirect) && (
          <Banner className='mt-3' type='error'>
            Please check your organisation name and try again.
          </Banner>
        )}
        <Row className='mt-4'>
          <Checkbox
            id='organisation'
            label='Remember this SAML organisation'
            checked={remember}
            onChange={(value) => {
              if (!value) {
                API.setCookie('saml')
              }
              setRemember(value)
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
          <Button type='submit' disabled={!organisation || isLoading}>
            Continue
          </Button>
        </div>
      </div>
    </form>
  )
}

export default SamlForm
