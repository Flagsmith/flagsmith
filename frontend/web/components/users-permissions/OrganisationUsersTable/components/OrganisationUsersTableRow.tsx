import Select from 'components/Select'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import API from 'project/api'
import { toast } from 'project/toast'
import { useUpdateOrganisationUserRoleMutation } from 'common/services/useUser'
import React from 'react'
import { Organisation, User } from 'common/types/responses'
import classNames from 'classnames'
import Constants from 'common/constants'
import { useCurrentUser } from 'common/hooks/useCurrentUser'
import { useIsOrganisationAdmin } from 'common/hooks/useCurrentOrganisation'
import map from 'lodash/map'
import Utils from 'common/utils/utils'
import UserAction from 'components/UserAction'
import LastLogin from './LastLogin'
import { getPlanBasedOption } from 'components/PlanBasedAccess'
import InactiveMembershipChip from 'components/users-permissions/InactiveMembershipChip'

interface OrganisationUsersTableRowProps {
  widths: number[]
  inspectPermissions: (user: User, organisationId: number) => void
  onEditClick: () => void
  onRemoveClick: () => void
  user: User
  organisation: Organisation
}

type Role = keyof typeof Constants.roles

const isRole = (role: string): role is Role =>
  Object.prototype.hasOwnProperty.call(Constants.roles, role)

const getRoleLabel = (role: string) =>
  isRole(role) ? Constants.roles[role] : undefined

const OrganisationUsersTableRow: React.FC<OrganisationUsersTableRowProps> = ({
  inspectPermissions,
  onEditClick,
  onRemoveClick,
  organisation,
  user,
  widths,
}) => {
  const currentUserId = useCurrentUser()?.id
  const isAdmin = useIsOrganisationAdmin()
  const { email, first_name, id, last_login, last_name, role } = user
  const isActiveUser = id === currentUserId
  const [updateUserRole] = useUpdateOrganisationUserRoleMutation()
  const roleChanged = (id: number, { value: role }: { value: string }) => {
    updateUserRole({ organisationId: organisation.id, role, userId: id })
      .unwrap()
      .then(() => API.trackEvent(Constants.events.UPDATE_USER_ROLE))
      .catch(() =>
        toast(
          "Failed to update this user's role. Please try again later",
          'danger',
        ),
      )
  }
  return (
    <Row
      data-test={`user-${email}`}
      space
      className={classNames('list-item clickable')}
      onClick={onEditClick}
      key={id}
    >
      <Flex className='table-column px-3 font-weight-medium'>
        <div className='d-flex align-items-center gap-2'>
          <span>
            {`${first_name} ${last_name}`} {isActiveUser && '(You)'}
          </span>
          <InactiveMembershipChip user={user} />
        </div>
        <div className='list-item-subtitle mt-1'>{email}</div>
      </Flex>

      <div
        style={{
          width: widths[0],
        }}
        className='table-column'
      >
        <div>
          {organisation.role === 'ADMIN' && !isActiveUser ? (
            <div>
              <Select
                data-test='select-role'
                placeholder='Select a role'
                value={
                  role && {
                    label: getRoleLabel(role),
                    value: role,
                  }
                }
                onChange={(e: InputEvent) =>
                  roleChanged(id, Utils.safeParseEventValue(e))
                }
                options={map(Constants.roles, (label, value) =>
                  value === 'ADMIN'
                    ? {
                        label,
                        value,
                      }
                    : getPlanBasedOption(
                        {
                          label,
                          value,
                        },
                        'RBAC',
                      ),
                )}
                menuPortalTarget={document.body}
                menuPosition='absolute'
                menuPlacement='auto'
                className='react-select select-xsm'
              />
            </div>
          ) : (
            <div className='px-3 fs-small lh-sm'>
              {getRoleLabel(role) || ''}
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          width: widths[1],
        }}
        className='table-column'
      >
        <LastLogin lastLogin={last_login} />
      </div>
      <div
        style={{
          width: widths[2],
        }}
        className='table-column d-flex justify-content-end'
      >
        <UserAction
          userName={email}
          onRemove={onRemoveClick}
          onEdit={onEditClick}
          canRemove={isAdmin}
          canEdit={isAdmin}
          canInspectPermissions={isAdmin}
          onInspectPermissions={() => {
            inspectPermissions(user, organisation.id)
          }}
        />
      </div>
    </Row>
  )
}

export default OrganisationUsersTableRow
