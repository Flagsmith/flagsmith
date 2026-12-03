import { openConfirm, openModal } from 'components/modals/base/Modal'
import API from 'project/api'
import { useRemoveOrganisationUserMutation } from 'common/services/useUser'
import React, { useMemo } from 'react'
import Constants from 'common/constants'
import {
  decorateUsersForSort,
  userTableSorting,
} from 'components/users-permissions/sortUsers'
import Tabs from 'components/navigation/TabMenu/Tabs'
import TabItem from 'components/navigation/TabMenu/TabItem'
import { Organisation, User } from 'common/types/responses'
import PanelSearch from 'components/PanelSearch'
import PermissionsTabs from 'components/PermissionsTabs'
import UsersGroups from 'components/UsersGroups'
import InspectPermissions from 'components/inspect-permissions/InspectPermissions'
import Format from 'common/utils/format'
import OrganisationUsersTableHeader from './components/OrganisationUsersTableHeader'
import OrganisationUsersTableRow from './components/OrganisationUsersTableRow'
import getUserDisplayName from 'common/utils/getUserDisplayName'
interface OrganisationUsersTableProps {
  users: User[]
  organisation: Organisation
  widths: number[]
}

const OrganisationUsersTable: React.FC<OrganisationUsersTableProps> = ({
  organisation,
  users,
  widths,
}) => {
  const editUserPermissions = (user: User, organisationId: number) => {
    openModal(
      user.first_name || user.last_name
        ? `${user.first_name} ${user.last_name}`
        : `${user.email}`,
      <div>
        <Tabs uncontrolled hideNavOnSingleTab className='mt-4 ml-3'>
          {user.role !== 'ADMIN' && (
            <TabItem tabLabel='Permissions'>
              <div className='pt-4'>
                <PermissionsTabs
                  uncontrolled
                  user={user}
                  orgId={organisationId}
                />
              </div>
            </TabItem>
          )}
          <TabItem tabLabel='Groups'>
            <div className='pt-4'>
              <UsersGroups user={user} orgId={organisationId} />
            </div>
          </TabItem>
        </Tabs>
      </div>,
      'p-0 side-modal',
    )
  }

  const inspectPermissions = (user: User, organisationId: number) => {
    openModal(
      getUserDisplayName(user),
      <div>
        <Tabs uncontrolled hideNavOnSingleTab className='mt-4 ml-3'>
          <TabItem tabLabel='Permissions'>
            <div className='pt-4'>
              <InspectPermissions
                uncontrolled
                user={user}
                orgId={organisationId}
              />
            </div>
          </TabItem>
        </Tabs>
      </div>,
      'p-0 side-modal',
    )
  }

  const [removeUser] = useRemoveOrganisationUserMutation()
  const deleteUser = (id: number, userDisplayName: string) => {
    openConfirm({
      body: (
        <div>
          Are you sure you want to remove the user{' '}
          <strong>{userDisplayName}</strong> from the organisation? This action
          cannot be undone.
        </div>
      ),
      destructive: true,
      onYes: () =>
        removeUser({ organisationId: organisation.id, userId: id })
          .unwrap()
          .then(() => API.trackEvent(Constants.events.DELETE_USER)),
      title: 'Delete User',
      yesText: 'Confirm',
    })
  }

  const sortableUsers = useMemo(
    () =>
      decorateUsersForSort(
        users,
        (user) =>
          Constants.roles[user.role as keyof typeof Constants.roles] || '',
      ),
    [users],
  )

  return (
    <PanelSearch
      id='org-members-list'
      title='Members'
      className='no-pad'
      header={<OrganisationUsersTableHeader widths={widths} />}
      items={sortableUsers}
      itemHeight={65}
      sorting={userTableSorting}
      renderRow={(user) => {
        const { email, first_name, id, last_name } = user

        const onRemoveClick = () => {
          deleteUser(
            id,
            Format.userDisplayName({
              email,
              firstName: first_name,
              lastName: last_name,
            }),
          )
        }
        const onEditClick = () => {
          editUserPermissions(user, organisation.id)
        }

        return (
          <OrganisationUsersTableRow
            widths={widths}
            inspectPermissions={inspectPermissions}
            onEditClick={onEditClick}
            onRemoveClick={onRemoveClick}
            user={user}
            organisation={organisation}
          />
        )
      }}
      renderNoResults={<div>You have no users in this organisation.</div>}
      filterRow={(item: User, search: string) => {
        const strToSearch = `${item.first_name} ${item.last_name} ${item.email}`
        return strToSearch.toLowerCase().indexOf(search.toLowerCase()) !== -1
      }}
    />
  )
}

export default OrganisationUsersTable
