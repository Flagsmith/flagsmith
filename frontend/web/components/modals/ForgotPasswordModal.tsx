import { closeModal } from './base/Modal'
import { useCreateForgotPasswordMutation } from 'common/services/useAuth'
import { toFetchError } from 'common/utils/fetchError'
import { FC, FormEvent, useState } from 'react'
import InputGroup from 'components/base/forms/InputGroup'
import Utils from 'common/utils/utils'
import ErrorMessage from 'components/ErrorMessage'
import Button from 'components/base/forms/Button'
import ModalHR from './ModalHR'

type ForgotPasswordModalType = {
  initialValue?: string
  onComplete?: () => void
}

const ForgotPasswordModal: FC<ForgotPasswordModalType> = ({
  initialValue,
  onComplete,
}) => {
  const [email, setEmail] = useState(initialValue)
  const [error, setError] = useState('')
  const [requestReset] = useCreateForgotPasswordMutation()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (email && Utils.isValidEmail(email)) {
      requestReset({ email })
        .unwrap()
        .then(() => {
          onComplete?.()
          closeModal()
        })
        .catch(async (e) => {
          setError(`${await toFetchError(e)}`)
        })
    }
  }
  return (
    <form onSubmit={handleSubmit}>
      <div className='modal-body'>
        <InputGroup
          className='mb-0'
          inputProps={{
            className: 'full-width mb-0',
            name: 'forgotPasswordEmail',
          }}
          title='Email Address'
          placeholder='email'
          type='email'
          value={email}
          onChange={(e: InputEvent) => setEmail(Utils.safeParseEventValue(e))}
        />

        <ErrorMessage error={error} />
      </div>
      <ModalHR />
      <div className='modal-footer'>
        <Button onClick={closeModal} theme='secondary' className='mr-2'>
          Cancel
        </Button>
        <Button
          type='submit'
          disabled={!Utils.isValidEmail(email)}
          onClick={handleSubmit}
        >
          Send
        </Button>
      </div>
    </form>
  )
}

export default ForgotPasswordModal
