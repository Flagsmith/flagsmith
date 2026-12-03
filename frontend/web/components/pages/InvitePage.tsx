import Loader from 'components/Loader'
import API from 'project/api'
import { useSession } from 'common/account/useSession'
import React, { FC, useEffect } from 'react'
import { useHistory, useParams } from 'react-router-dom'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import { useAccount } from 'common/hooks/useAccount'

const getErrorMessage = (error: unknown) => {
  switch (error) {
    case 'No Invite matches the given query.':
    case 'Not found.':
      return 'We could not validate your invite, please check the invite URL and email address you have entered is correct.'
    case 'Please upgrade your plan to add additional seats/users':
      return 'The organisation you have been invited to has no seats available. Please contact the organisation administrator to resolve this before trying again.'
    default:
      return typeof error === 'string' ? error : 'Something went wrong.'
  }
}

const InvitePage: FC = () => {
  const { acceptInvite, selectOrganisation } = useSession()
  const { id } = useParams<{ id: string }>()
  const history = useHistory()
  const { error } = useAccount()

  useEffect(() => {
    API.trackPage(Constants.pages.INVITE)
    acceptInvite(id).then((organisationId) => {
      if (organisationId === undefined) return
      selectOrganisation(organisationId)
      history.replace(Utils.getOrganisationHomePage(`${organisationId}`))
    })
  }, [acceptInvite, selectOrganisation, history, id])

  return (
    <div className='app-container'>
      <div className='centered-container'>
        <div>
          {error ? (
            <div>
              <h3 className='pt-5'>Oops</h3>
              <p>{getErrorMessage(error)}</p>
            </div>
          ) : (
            <Loader />
          )}
        </div>
      </div>
    </div>
  )
}

export default InvitePage
