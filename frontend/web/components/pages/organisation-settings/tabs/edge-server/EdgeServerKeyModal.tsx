import { FC, FormEvent, useEffect, useId, useState } from 'react'
import moment from 'moment'
import {
  useCreateEdgeServerKeyMutation,
  useUpdateEdgeServerKeyMutation,
} from 'common/services/useEdgeServerKey'
import { EdgeServerKey } from 'common/types/responses'
import { getApiErrorMessage } from 'common/utils/apiErrorMessage'
import Utils from 'common/utils/utils'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import FieldLabel from 'components/base/forms/FieldLabel'
import InputGroup from 'components/base/forms/InputGroup'
import DateSelect from 'components/DateSelect'
import {
  setInterceptClose,
  setModalTitle,
} from 'components/modals/base/ModalDefault'
import getExpiryDate from './getExpiryDate'
import SaveEdgeServerKey from './SaveEdgeServerKey'

const NAME_MAX_LENGTH = 50

const refuseToClose = () => Promise.resolve(false)

type EdgeServerKeyModalProps = {
  edgeServerKey?: EdgeServerKey
  organisationId: number
}

const EdgeServerKeyModal: FC<EdgeServerKeyModalProps> = ({
  edgeServerKey,
  organisationId,
}) => {
  const expiryInputId = useId()
  const [name, setName] = useState(edgeServerKey?.name ?? '')
  const [expiryDate, setExpiryDate] = useState(
    edgeServerKey?.expiry_date ?? null,
  )
  const [
    createEdgeServerKey,
    { data: createdKey, error: createError, isLoading: isCreating },
  ] = useCreateEdgeServerKeyMutation()
  const [updateEdgeServerKey, { error: updateError, isLoading: isUpdating }] =
    useUpdateEdgeServerKeyMutation()
  const error = createError || updateError

  useEffect(() => {
    if (!isCreating) {
      return
    }
    setInterceptClose(refuseToClose)
    return () => setInterceptClose(null)
  }, [isCreating])

  const save = (event: FormEvent) => {
    event.preventDefault()
    const body = { expiry_date: expiryDate, name: name.trim() }
    if (edgeServerKey) {
      updateEdgeServerKey({
        body,
        organisation_id: organisationId,
        prefix: edgeServerKey.prefix,
      })
        .unwrap()
        .then(() => {
          toast('Edge Server key updated')
          closeModal()
        })
        .catch(() => null)
    } else {
      createEdgeServerKey({ body, organisation_id: organisationId })
        .unwrap()
        .then(() => setModalTitle('Save your new key'))
        .catch(() => null)
    }
  }

  if (createdKey) {
    return <SaveEdgeServerKey fullKey={createdKey.key} />
  }

  return (
    <form className='p-4' onSubmit={save}>
      <InputGroup
        title='Name'
        inputProps={{ className: 'full-width', maxLength: NAME_MAX_LENGTH }}
        value={name}
        onChange={(event: InputEvent) =>
          setName(Utils.safeParseEventValue(event))
        }
        placeholder='e.g. eu-west-1 servers'
      />
      <FieldLabel htmlFor={expiryInputId}>Expiry</FieldLabel>
      <DateSelect
        id={expiryInputId}
        isValid
        onChange={(date) =>
          setExpiryDate(
            date ? getExpiryDate(date, new Date()).toISOString() : null,
          )
        }
        selected={expiryDate ? new Date(expiryDate) : null}
        value={
          expiryDate ? moment(expiryDate).format('D MMM YYYY HH:mm') : 'Never'
        }
      />
      <div className='d-flex align-items-center justify-content-between mt-2'>
        <span className='text-muted'>Pick a date, or leave it as never.</span>
        {!!expiryDate && (
          <Button variant='text' onClick={() => setExpiryDate(null)}>
            Clear date
          </Button>
        )}
      </div>
      {!!error && (
        <Banner type='error' className='mt-3'>
          {getApiErrorMessage(error, 'Could not save the key')}
        </Banner>
      )}
      <div className='text-right mt-4'>
        <Button variant='secondary' className='mr-2' onClick={closeModal}>
          Cancel
        </Button>
        <Button
          type='submit'
          disabled={!name.trim()}
          isLoading={isCreating || isUpdating}
        >
          {edgeServerKey ? 'Save' : 'Create'}
        </Button>
      </div>
    </form>
  )
}

export default EdgeServerKeyModal
