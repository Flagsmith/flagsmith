import React, { ChangeEvent, FC, FormEvent, useState } from 'react'
import API from 'project/api'
import { useCreateSamlLoginRequestMutation } from 'common/services/useSamlLogin'
import { getSamlRedirect } from 'common/utils/samlRedirect'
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
        const location = getSamlRedirect(res)
        if (location) {
          document.location.href = location
        } else {
          setNoRedirect(true)
        }
      })
      .catch(() => undefined)
  }

  return (
    <form onSubmit={submit} className='saml-form'>
      <div className='modal-body'>
        <InputGroup
          inputProps={{ className: 'full-width' }}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            setOrganisation(e.target.value)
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
      <div className='modal-footer gap-2'>
        <Button onClick={closeModal} theme='secondary'>
          Cancel
        </Button>
        <Button type='submit' disabled={!organisation || isLoading}>
          Continue
        </Button>
      </div>
    </form>
  )
}

export default SamlForm
