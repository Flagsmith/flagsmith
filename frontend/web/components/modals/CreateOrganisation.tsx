import { closeModal } from './base/Modal'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import { useSession } from 'common/account/useSession'
import { useAccount } from 'common/hooks/useAccount'
import Utils from 'common/utils/utils'
import Button from 'components/base/forms/Button'
import InputGroup from 'components/base/forms/InputGroup'
import { FC, useState } from 'react'
import { organisationService } from 'common/services/useOrganisation'

type CreateOrganisationModalProps = {
  onCreated?: (organisationId: number) => void
}

const CreateOrganisationModal: FC<CreateOrganisationModalProps> = ({
  onCreated,
}) => {
  const dispatch = useAppDispatch()
  const { createOrganisation, selectOrganisation } = useSession()
  const [name, setName] = useState('')
  const isSaving = useAccount().status === 'saving'

  const onSave = (id: number) => {
    selectOrganisation(id)
    dispatch(
      organisationService.util.invalidateTags([
        { id: 'LIST', type: 'Organisation' },
      ]),
    )
    closeModal()
    onCreated?.(id)
  }

  return (
    <div className='p-4'>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          createOrganisation(name).then((id) => {
            if (id !== undefined) onSave(id)
          })
        }}
      >
        <InputGroup
          inputProps={{ className: 'full-width', name: 'orgName' }}
          title='Organisation Name'
          placeholder='E.g. ACME Ltd'
          onChange={(e: React.FormEvent<HTMLInputElement>) =>
            setName(Utils.safeParseEventValue(e))
          }
          className='mb-5'
        />
        <div className='text-right'>
          <Button
            type='submit'
            disabled={isSaving || !name}
            id='create-org-btn'
          >
            Create Organisation
          </Button>
        </div>
      </form>
    </div>
  )
}

export default CreateOrganisationModal
