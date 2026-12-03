import { readQuery } from 'common/utils/readQuery'
import Loader from './Loader'
import Tooltip from './Tooltip'
import Flex from './base/grid/Flex'
import FormGroup from './base/grid/FormGroup'
import Row from './base/grid/Row'
import {
  closeModal,
  closeModal2,
  openModal,
  openModal2,
} from './modals/base/Modal'
import { toast } from 'project/toast'
import { useOrganisationUsers } from 'common/hooks/useOrganisationData'
import React, { FC, forwardRef, useCallback, useEffect, useState } from 'react'
import { find } from 'lodash'
import Icon from './icons/Icon'
import FieldLabel from './base/forms/FieldLabel'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import {
  userPermissionsService,
  useSaveEntityPermissionsMutation,
} from 'common/services/useUserPermissions'
import {
  AvailablePermission,
  GroupPermission,
  Role,
  RolePermission,
  User,
  UserGroupSummary,
  UserPermission,
} from 'common/types/responses'
import { useCurrentUser } from 'common/hooks/useCurrentUser'
import { useCurrentOrganisation } from 'common/hooks/useCurrentOrganisation'
import Format from 'common/utils/format'
import PanelSearch from './PanelSearch'
import Button from './base/forms/Button'
import InfoMessage from './InfoMessage'
import Switch from './Switch'
import TabItem from './navigation/TabMenu/TabItem'
import Tabs from './navigation/TabMenu/Tabs'
import UserGroupList from './UserGroupList'
import { PermissionLevel, Req, PermissionRoleType } from 'common/types/requests'
import { useGetAvailablePermissionsQuery } from 'common/services/useAvailablePermissions'
import ConfigProvider from 'common/providers/ConfigProvider'
import {
  useCreateRolePermissionsMutation,
  useGetRoleEnvironmentPermissionsQuery,
  useGetRoleOrganisationPermissionsQuery,
  useGetRoleProjectPermissionsQuery,
  useUpdateRolePermissionsMutation,
} from 'common/services/useRolePermission'

import {
  useCreateRolesPermissionUsersMutation,
  useDeleteRolesPermissionUsersMutation,
} from 'common/services/useRolesUser'

import {
  useCreateRolePermissionGroupMutation,
  useDeleteRolePermissionGroupMutation,
} from 'common/services/useRolePermissionGroup'

import {
  useDeleteUserWithRolesMutation,
  useGetUserWithRolesQuery,
} from 'common/services/useUserWithRole'

import {
  useDeleteGroupWithRoleMutation,
  useGetGroupWithRoleQuery,
} from 'common/services/useGroupWithRole'

import MyRoleSelect from './MyRoleSelect'
import Panel from './base/grid/Panel'
import classNames from 'classnames'
import { useHasPermission } from 'common/providers/Permission'
import PlanBasedAccess from './PlanBasedAccess'
import { PermissionRow } from './PermissionRow'
import Utils from 'common/utils/utils'
import RemoveViewPermissionModal from './RemoveViewPermissionModal'
import { useHistory } from 'react-router-dom'
import getUserDisplayName from 'common/utils/getUserDisplayName'
import Permissions from './inspect-permissions/Permissions'
import UserAction from './UserAction'
import {
  decorateUsersForSort,
  userTableSorting,
} from './users-permissions/sortUsers'
import { isOrgAdmin } from './users-permissions/isOrgAdmin'
import InactiveMembershipChip from './users-permissions/InactiveMembershipChip'

type EditPermissionModalType = {
  group?: UserGroupSummary
  id: number | string
  className?: string
  isGroup?: boolean
  level: PermissionLevel
  name?: string
  onSave?: () => void
  envId?: number | string | undefined
  parentId?: number | string
  parentLevel?: PermissionLevel
  parentSettingsLink?: string
  roleTabTitle?: string
  permissions?: UserPermission[]
  user?: User
  role?: Role
  roles?: Role[]
  permissionChanged?: () => void
  isEditUserPermission?: boolean
  isEditGroupPermission?: boolean
  isEditRolePermission?: boolean
}

type EditPermissionsType = Omit<EditPermissionModalType, 'onSave'> & {
  onSaveGroup?: () => void
  onSaveUser?: () => void
  tabClassName?: string
}
type EntityPermissions = Omit<
  RolePermission,
  'user' | 'id' | 'group' | 'isGroup'
> & {
  id?: number
  group?: number
  user?: number
  tags?: number[]
}

const withAdminPermissions = (InnerComponent: any) => {
  const WrappedComponent: FC<EditPermissionModalType> = (props) => {
    const { id, level } = props
    const notReady = !id || !level
    const { isLoading: permissionsLoading, permission } = useHasPermission({
      id: id,
      level,
      permission: 'ADMIN',
    })

    if (permissionsLoading || notReady) {
      return (
        <div className='my-4 text-center'>
          <Loader />
        </div>
      )
    }
    if (!permission) {
      return (
        <div
          className='my-4 text-center text-muted'
          data-test='no-organisation-permissions'
        >
          To manage permissions you need to be admin of this {level}.
        </div>
      )
    }

    return <InnerComponent {...props} />
  }
  return WrappedComponent
}

const _EditPermissionsModal: FC<EditPermissionModalType> = withAdminPermissions(
  forwardRef((props: EditPermissionModalType) => {
    const dispatch = useAppDispatch()
    const [saveEntityPermissions] = useSaveEntityPermissionsMutation()
    const loadEntityPermissions = (
      level: PermissionLevel,
      entityId: number | string,
    ) =>
      readQuery(
        dispatch(
          userPermissionsService.endpoints.getEntityPermissions.initiate({
            id: entityId,
            isGroup: !!isGroup,
            level,
          }),
        ),
      )
    const {
      className,
      envId,
      group,
      id,
      isEditGroupPermission,
      isEditUserPermission,
      isGroup,
      level,
      name,
      onSave,
      parentId,
      parentLevel,
      parentSettingsLink,
      permissionChanged,
      role,
      roles,
      user,
    } = props

    const history = useHistory()

    const [entityPermissions, setEntityPermissions] =
      useState<EntityPermissions>({
        admin: false,
        permissions: [],
      })
    const [parentError, setParentError] = useState(false)
    const [saving, setSaving] = useState(false)
    const [showRoles, setShowRoles] = useState<boolean>(false)
    const [valueChanged, setValueChanged] = useState(false)

    const levelUpperCase = level.toUpperCase()
    const viewPermission = `VIEW_${levelUpperCase}`
    let projectId: number | string | undefined
    if (props.level === 'project') {
      projectId = props.id
    } else if (props.level === 'environment') {
      projectId = props.parentId
    }

    const [permissionWasCreated, setPermissionWasCreated] =
      useState<boolean>(false)
    const [rolesSelected, setRolesSelected] = useState<
      {
        role: number
        user_role_id: number | undefined
        group_role_id: number | undefined
      }[]
    >([])

    const { data: permissions } = useGetAvailablePermissionsQuery({ level })
    const { data: userWithRolesData, isSuccess: userWithRolesDataSuccesfull } =
      useGetUserWithRolesQuery(
        {
          org_id: Number(id),
          user_id: parseInt(`${user?.id}`),
        },
        { skip: level !== 'organisation' || !user?.id },
      )

    const {
      data: groupWithRolesData,
      isSuccess: groupWithRolesDataSuccesfull,
    } = useGetGroupWithRoleQuery(
      {
        group_id: parseInt(`${group?.id}`),
        org_id: Number(id),
      },
      { skip: level !== 'organisation' || !group?.id },
    )

    useEffect(() => {
      if (user && userWithRolesDataSuccesfull) {
        const resultArray = userWithRolesData?.results?.map((userRole) => ({
          group_role_id: undefined,
          role: userRole.id,
          user_role_id: user?.id,
        }))
        setRolesSelected(resultArray)
      }
      //eslint-disable-next-line
    }, [userWithRolesDataSuccesfull])

    useEffect(() => {
      if (group && groupWithRolesDataSuccesfull) {
        const resultArray = groupWithRolesData?.results?.map((groupRole) => ({
          group_role_id: group?.id,
          role: groupRole.id,
          user_role_id: undefined,
        }))
        setRolesSelected(resultArray)
      }
      //eslint-disable-next-line
    }, [groupWithRolesDataSuccesfull])

    const processResults = (
      results: (UserPermission | GroupPermission | RolePermission)[],
    ) => {
      const findPermissionByGroup = () => {
        return find(
          results || [],
          (r) => (r as GroupPermission).group.id === group?.id,
        )
      }

      const findPermissionByRole = () => {
        return find(
          results || [],
          (r) => (r as GroupPermission).role === role?.id,
        )
      }

      const findPermissionByUser = () => {
        return find(
          results || [],
          (r) => (r as UserPermission).user?.id === user?.id,
        )
      }

      let foundPermission
      if (isGroup) {
        foundPermission = findPermissionByGroup()
      } else if (role) {
        foundPermission = findPermissionByRole()
      } else {
        foundPermission = findPermissionByUser()
      }

      const isProjectOrEnvironmentRole =
        role && (level === 'project' || level === 'environment')

      const processPermissions = () => {
        if (isProjectOrEnvironmentRole) {
          return foundPermission?.permissions || []
        }

        return (foundPermission?.permissions || []).map((v) => ({
          permission_key: v,
          tags: [],
        }))
      }

      return {
        ...(foundPermission || {}),
        group: group?.id,
        //Since role permissions and other permissions are different in data structure, adjust permissions to match
        permissions: processPermissions(),
        user: user?.id,
      } as EntityPermissions
    }

    const [
      createRolePermissionUser,
      { data: usersData, isSuccess: userAdded },
    ] = useCreateRolesPermissionUsersMutation()

    const [deleteRolePermissionUser] = useDeleteRolesPermissionUsersMutation()
    const [deleteUserWithRoles] = useDeleteUserWithRolesMutation()
    const [deleteGroupWithRoles] = useDeleteGroupWithRoleMutation()
    const [
      createRolePermissionGroup,
      { data: groupsData, isSuccess: groupAdded },
    ] = useCreateRolePermissionGroupMutation()
    const [parentWarning, setParentWarning] = useState(false)

    const [deleteRolePermissionGroup] = useDeleteRolePermissionGroupMutation()

    const [
      updateRolePermissions,
      {
        isError: errorUpdating,
        isLoading: isRolePermUpdating,
        isSuccess: isRolePermUpdated,
      },
    ] = useUpdateRolePermissionsMutation()

    const [
      createRolePermissions,
      {
        isError: errorCreating,
        isLoading: isRolePermCreating,
        isSuccess: isRolePermCreated,
      },
    ] = useCreateRolePermissionsMutation()

    const tagBasedPermissions = !!role
    useEffect(() => {
      const isSaving = isRolePermCreating || isRolePermUpdating
      if (isSaving) {
        setSaving(true)
      }
      if (isRolePermCreated || isRolePermUpdated) {
        setPermissionWasCreated(true)
        toast(
          `${level.charAt(0).toUpperCase() + level.slice(1)} permissions Saved`,
        )
        permissionChanged?.()
        onSave?.()
        setSaving(false)
      }
      if (errorUpdating || errorCreating) {
        setSaving(false)
      }

      //eslint-disable-next-line
    }, [
      errorUpdating,
      errorCreating,
      isRolePermCreated,
      isRolePermUpdated,
      isRolePermCreating,
      isRolePermUpdating,
    ])

    const { data: organisationPermissions, isLoading: organisationIsLoading } =
      useGetRoleOrganisationPermissionsQuery(
        {
          organisation_id: parseInt(`${role?.organisation}`),
          role_id: parseInt(`${role?.id}`),
        },
        { skip: !role || level !== 'organisation' },
      )

    const { data: projectPermissions, isLoading: projectIsLoading } =
      useGetRoleProjectPermissionsQuery(
        {
          organisation_id: parseInt(`${role?.organisation}`),
          project_id: parseInt(`${id}`),
          role_id: parseInt(`${role?.id}`),
        },
        {
          skip:
            !id ||
            !!envId ||
            // TODO: https://github.com/Flagsmith/flagsmith/issues/3020
            !role?.organisation ||
            level !== 'project',
        },
      )

    const { data: envPermissions, isLoading: envIsLoading } =
      useGetRoleEnvironmentPermissionsQuery(
        {
          env_id: parseInt(`${envId || id}`),
          organisation_id: parseInt(`${role?.organisation}`),
          role_id: parseInt(`${role?.id}`),
        },
        {
          skip: !role || (!envId && !id) || level !== 'environment',
        },
      )

    useEffect(() => {
      if (
        !organisationIsLoading &&
        organisationPermissions &&
        level === 'organisation'
      ) {
        const entityPermissions = processResults(
          organisationPermissions.results,
        )
        setEntityPermissions(entityPermissions)
      }
      //eslint-disable-next-line
    }, [organisationPermissions, organisationIsLoading])

    useEffect(() => {
      if (!projectIsLoading && projectPermissions && level === 'project') {
        const entityPermissions = processResults(projectPermissions?.results)
        setEntityPermissions(entityPermissions)
      }
      //eslint-disable-next-line
    }, [projectPermissions, projectIsLoading])

    useEffect(() => {
      if (!envIsLoading && envPermissions && level === 'environment') {
        const entityPermissions = processResults(envPermissions?.results)
        setEntityPermissions(entityPermissions)
      }
      //eslint-disable-next-line
    }, [envPermissions, envIsLoading])

    useEffect(() => {
      let parentGet: Promise<unknown> = Promise.resolve()
      if (!role && parentLevel && parentId) {
        parentGet = loadEntityPermissions(parentLevel, parentId)
          .then((results) => {
            const entityPermissions = processResults(results)
            if (
              !entityPermissions.admin &&
              !entityPermissions.permissions.find(
                (v) => v.permission_key === `VIEW_${parentLevel.toUpperCase()}`,
              )
            ) {
              // e.g. trying to set an environment permission but don't have view_project
              setParentError(true)
            } else {
              setParentError(false)
            }
          })
          .catch(() => {
            setParentWarning(true)
            return []
          })
      }
      if (!role) {
        parentGet
          .then(() => {
            loadEntityPermissions(level, id).then((results) => {
              const entityPermissions = processResults(results)
              setEntityPermissions(entityPermissions)
            })
          })
          .catch(() => {
            setParentError(true)
          })
      }
      //eslint-disable-next-line
    }, [])

    const isAdmin = entityPermissions && entityPermissions.admin

    const hasPermission = (key: string) => {
      if (isAdmin) return true
      return !!entityPermissions.permissions.find(
        (permission) => permission.permission_key === key,
      )
    }

    const save = useCallback(() => {
      const entityId = entityPermissions.id ?? ''
      setValueChanged(false)
      if (!role) {
        const permissions = entityPermissions.permissions.map(
          (v) => v.permission_key,
        )
        const payload = {
          ...entityPermissions,
          permissions,
        }

        setSaving(true)
        saveEntityPermissions({
          body: payload,
          entityId,
          id,
          isGroup: !!isGroup,
          level,
        })
          .unwrap()
          .then((res) => {
            setEntityPermissions({
              ...res,
              permissions: (res.permissions || []).map((v) => ({
                permission_key: v,
                tags: [],
              })),
            })
            toast(`${Utils.capitalize(level)} Permissions Saved`)
            onSave?.()
          })
          .catch(() => {
            toast(`Error Saving Permissions`, 'danger')
          })
          .finally(() => {
            setSaving(false)
          })
      } else {
        const body = {
          permissions:
            level === 'organisation'
              ? entityPermissions.permissions.map((v) => v.permission_key)
              : entityPermissions.permissions,
        } as Partial<Req['createRolePermission']['body']>
        if (level === 'project') {
          body.admin = entityPermissions.admin
          body.project = Number(id)
        }
        if (level === 'environment') {
          body.admin = entityPermissions.admin
          body.environment = (envId || id) as number
        }
        if (entityId || permissionWasCreated) {
          updateRolePermissions({
            body: body as Req['createRolePermission']['body'],
            id: entityId as number,
            level:
              level === 'organisation'
                ? level
                : (`${level}s` as PermissionLevel),
            organisation_id: role.organisation,
            role_id: role.id,
          }).then(onRoleSaved as any)
        } else {
          createRolePermissions({
            body: body as Req['createRolePermission']['body'],
            level:
              level === 'organisation'
                ? level
                : (`${level}s` as PermissionLevel),
            organisation_id: role.organisation,
            role_id: role.id,
          }).then(onRoleSaved as any)
        }
      }
    }, [
      createRolePermissions,
      saveEntityPermissions,
      entityPermissions,
      envId,
      id,
      isGroup,
      level,
      onSave,
      permissionWasCreated,
      role,
      updateRolePermissions,
    ])
    const [limitedPermissions, setLimitedPermissions] = useState<string[]>([])

    useEffect(() => {
      if (valueChanged) {
        save()
      }
      //eslint-disable-next-line
    }, [valueChanged])

    const selectPermissions = (
      key: string,
      value: PermissionRoleType,
      tags: number[] = [],
    ) => {
      const updatedPermissions = [
        ...entityPermissions.permissions.filter(
          (v) => v.permission_key !== key,
        ),
      ]
      const updatedLimitedPermissions = limitedPermissions.filter(
        (v) => v !== key,
      )
      if (value === PermissionRoleType.NONE) {
        setEntityPermissions({
          ...entityPermissions,
          permissions: updatedPermissions,
        })
      } else {
        setEntityPermissions({
          ...entityPermissions,
          permissions: updatedPermissions.concat([
            {
              permission_key: key,
              tags,
            },
          ]),
        })
      }
      if (value === PermissionRoleType.GRANTED_FOR_TAGS) {
        setLimitedPermissions(updatedLimitedPermissions.concat([key]))
      } else {
        setLimitedPermissions(updatedLimitedPermissions)
      }
    }
    const togglePermission = (key: string) => {
      if (role) {
        permissionChanged?.()
        const updatedPermissions = [...entityPermissions.permissions]
        const index = updatedPermissions.findIndex(
          (v) => v.permission_key === key,
        )
        if (index === -1) {
          updatedPermissions.push({ permission_key: key, tags: [] })
        } else {
          updatedPermissions.splice(index, 1)
        }

        return setEntityPermissions({
          ...entityPermissions,
          permissions: updatedPermissions,
        })
      }

      const newEntityPermissions = { ...entityPermissions }

      const index = newEntityPermissions.permissions.findIndex(
        (v) => v.permission_key === key,
      )
      if (index === -1) {
        newEntityPermissions.permissions.push({
          permission_key: key,
          tags: [],
        })
      } else if (level !== 'organisation' && key === viewPermission) {
        newEntityPermissions.permissions = []
      } else {
        newEntityPermissions.permissions.splice(index, 1)
      }
      setEntityPermissions(newEntityPermissions)
    }

    const toggleAdmin = () => {
      permissionChanged?.()
      setEntityPermissions({
        ...entityPermissions,
        admin: !entityPermissions.admin,
      })
    }
    const addRole = (roleId: number) => {
      if (level === 'organisation') {
        if (user) {
          createRolePermissionUser({
            data: {
              user: user.id,
            },
            organisation_id: Number(id),
            role_id: roleId,
          })
        }
        if (group) {
          createRolePermissionGroup({
            data: {
              group: group.id,
            },
            organisation_id: Number(id),
            role_id: roleId,
          })
        }
      }
    }

    const onRoleRemoved = (res: { error?: any }) => {
      if (!res?.error) {
        toast('User role removed')
      } else {
        toast('Error removing role', 'danger')
      }
    }

    const onRoleSaved = (res: { error?: any }) => {
      // @ts-ignore rtk incorrect types
      if (res.error) {
        toast('Failed to Save', 'danger')
      }
    }

    const removeOwner = (roleId: number) => {
      const roleSelected = rolesAdded.find((item) => item.id === roleId)
      if (level === 'organisation') {
        if (user) {
          if (isEditUserPermission) {
            deleteUserWithRoles({
              org_id: Number(id),
              role_id: roleId,
              user_id: user?.id,
            }).then(onRoleRemoved as any)
          } else {
            deleteRolePermissionUser({
              organisation_id: Number(id),
              role_id: roleId,
              user_id: roleSelected?.user_role_id ?? 0,
            }).then(onRoleRemoved as any)
          }
        }
        if (group) {
          if (isEditGroupPermission) {
            deleteGroupWithRoles({
              group_id: group?.id,
              org_id: Number(id),
              role_id: roleId,
            }).then(onRoleRemoved as any)
          } else if (roleSelected) {
            deleteRolePermissionGroup({
              group_id: roleSelected.group_role_id ?? 0,
              organisation_id: Number(id),
              role_id: roleId,
            }).then(onRoleRemoved as any)
          }
        }
      }
      setRolesSelected((rolesSelected || []).filter((v) => v.role !== roleId))
    }

    useEffect(() => {
      if (userAdded || groupAdded) {
        if (user) {
          setRolesSelected(
            (rolesSelected || []).concat({
              group_role_id: undefined,
              role: usersData?.role ?? 0,
              user_role_id: usersData?.id,
            }),
          )
        }
        if (group) {
          setRolesSelected(
            (rolesSelected || []).concat({
              group_role_id: groupsData?.id,
              role: groupsData?.role ?? 0,
              user_role_id: undefined,
            }),
          )
        }
        toast('Role assigned')
      }
      //eslint-disable-next-line
    }, [userAdded, usersData, groupsData, groupAdded])

    const getRoles = (
      roles: Role[] = [],
      selectedRoles: typeof rolesSelected,
    ) => {
      return roles
        .filter((v) => selectedRoles.find((a) => a.role === v.id))
        .map((role) => {
          const matchedRole = selectedRoles.find((r) => r.role === role.id)
          if (matchedRole) {
            if (user) {
              return {
                group_role_id: undefined,
                ...role,
                user_role_id: matchedRole.user_role_id,
              }
            }
            if (group) {
              return {
                user_role_id: undefined,
                ...role,
                group_role_id: matchedRole.group_role_id,
              }
            }
          }
          return {
            group_role_id: undefined,
            user_role_id: undefined,
            ...role,
          }
        })
    }

    const getEditText = () => {
      if (isGroup) {
        return `the ${group?.name ?? ''} group`
      }
      if (user) {
        return `${getUserDisplayName(user)}`
      }
      if (role) {
        return role.name
      }
      return name
    }

    const rolesAdded = getRoles(roles, rolesSelected || [])

    return !permissions || !entityPermissions ? (
      <div className='modal-body text-center'>
        <Loader />
      </div>
    ) : (
      <PlanBasedAccess className='px-4 pt-4' feature={'RBAC'} theme={'page'}>
        <div>
          <div className={classNames('modal-body', className || 'px-4 mt-4')}>
            {level !== 'organisation' && (
              <div className='mb-2'>
                <Row className={role ? 'py-2' : ''}>
                  <Flex>
                    <div className='font-weight-medium text-default mb-1'>
                      Administrator
                    </div>
                  </Flex>
                  <Switch
                    disabled={saving}
                    data-test={`admin-switch-${level}`}
                    onChange={() => {
                      toggleAdmin()
                      setValueChanged(true)
                    }}
                    checked={isAdmin}
                  />
                </Row>
              </div>
            )}
            <PanelSearch
              filterRow={(item: AvailablePermission, search: string) => {
                const name = Format.enumeration.get(item.key).toLowerCase()
                return name.includes(search?.toLowerCase() || '')
              }}
              title='Permissions'
              className='no-pad mb-2 overflow-visible'
              items={permissions}
              renderRow={(p) => (
                <PermissionRow
                  key={p.key}
                  permission={p}
                  level={level}
                  projectId={projectId}
                  entityPermissions={entityPermissions}
                  limitedPermissions={limitedPermissions}
                  isAdmin={isAdmin}
                  isSaving={saving}
                  isTagBasedPermissions={tagBasedPermissions}
                  onValueChanged={(
                    permissionKey: string,
                    shouldToggle?: boolean,
                  ) => {
                    const showRemoveViewPermissionModal =
                      level !== 'organisation' &&
                      permissionKey === viewPermission &&
                      hasPermission(viewPermission) &&
                      entityPermissions.permissions.length > 1

                    if (showRemoveViewPermissionModal) {
                      return openModal2(
                        `Remove View ${Utils.capitalize(level)} Permission`,
                        <RemoveViewPermissionModal
                          level={level}
                          onConfirm={() => {
                            setValueChanged(true)
                            togglePermission(permissionKey)
                            closeModal2()
                          }}
                          onCancel={() => {
                            closeModal2()
                          }}
                        />,
                      )
                    }

                    setValueChanged(true)

                    if (shouldToggle) {
                      togglePermission(permissionKey)
                    }
                  }}
                  onSelectPermissions={selectPermissions}
                />
              )}
            />

            <p className='text-right mt-5 text-default'>
              This will edit the permissions for{' '}
              <strong>{getEditText()}</strong>.
            </p>

            {!!parentWarning && (
              <InfoMessage>
                You do not have permission to verify whether this user has view
                access for this {parentLevel}. If you need assistance, please
                contact a {parentLevel} administrator.
              </InfoMessage>
            )}
            {parentError && !role && (
              <div className='mt-4'>
                <InfoMessage>
                  The selected {isGroup ? 'group' : 'user'} does not have
                  explicit user permissions to view this {parentLevel}. If the
                  user does not belong to any groups with this permissions, you
                  may have to adjust their permissions in{' '}
                  <a
                    onClick={() => {
                      if (parentSettingsLink) {
                        history.push(parentSettingsLink)
                      }
                      closeModal()
                    }}
                  >
                    <strong>{parentLevel} settings</strong>
                  </a>
                  .
                </InfoMessage>
              </div>
            )}
          </div>
          {roles && level === 'organisation' && (
            <FormGroup className='px-4'>
              <div className='form-group full-width'>
                <FieldLabel tooltip='Assigns what role the user/group will have'>
                  Assign roles
                </FieldLabel>
                <div>
                  <Row>
                    <strong style={{ width: 70 }}>Roles: </strong>
                    {rolesAdded?.map((r) => (
                      <Row
                        key={r.id}
                        onClick={() => removeOwner(r.id)}
                        className='chip'
                        style={{ marginBottom: 4, marginTop: 4 }}
                      >
                        <span className='font-weight-bold'>{r.name}</span>
                        <span className='chip-icon'>
                          <Icon name='close' width={18} />
                        </span>
                      </Row>
                    ))}
                    <Button
                      theme='text'
                      onClick={() => setShowRoles(true)}
                      style={{ width: 70 }}
                    >
                      Add Role
                    </Button>
                  </Row>
                </div>
              </div>
            </FormGroup>
          )}
          {level !== 'environment' && level !== 'project' && (
            <div className='px-4'>
              <MyRoleSelect
                orgId={id}
                level={level}
                value={rolesSelected?.map((v) => v.role)}
                onAdd={addRole}
                onRemove={removeOwner}
                isOpen={showRoles}
                onToggle={() => setShowRoles(!showRoles)}
              />
            </div>
          )}
        </div>
      </PlanBasedAccess>
    )
  }),
)

export const EditPermissionsModal = ConfigProvider(
  _EditPermissionsModal,
) as unknown as FC<EditPermissionModalType>

const rolesWidths = [250, 600, 100]
const EditPermissions: FC<EditPermissionsType> = (props) => {
  const currentUser = useCurrentUser()
  const organisationUsers = useOrganisationUsers()
  const organisation = useCurrentOrganisation()
  const {
    envId,
    id,
    isEditRolePermission,
    level,
    onSaveGroup,
    onSaveUser,
    parentId,
    parentLevel,
    parentSettingsLink,
    permissions,
    roleTabTitle,
    roles,
    tabClassName,
  } = props

  const [tab, setTab] = useState<number>()
  const hasRbac = !!Utils.getPlansPermission('RBAC')
  const inspectUserPermissions = (user: User) => {
    openModal(
      getUserDisplayName(user),
      <div className='p-4'>
        <Permissions
          level={level}
          levelId={id}
          userId={user.id}
          projectId={level === 'environment' ? Number(parentId) : Number(id)}
        />
      </div>,
      'p-0 side-modal',
    )
  }
  const editUserPermissions = (user: User) => {
    openModal(
      `Edit ${Format.camelCase(level)} Permissions`,
      <EditPermissionsModal
        name={`${getUserDisplayName(user)}`}
        id={id}
        onSave={onSaveUser}
        level={level}
        parentId={parentId}
        parentLevel={parentLevel}
        parentSettingsLink={parentSettingsLink}
        user={user}
      />,
      'p-0 side-modal',
    )
  }

  const editGroupPermissions = (group: UserGroupSummary) => {
    openModal(
      `Edit ${Format.camelCase(level)} Permissions`,
      <EditPermissionsModal
        name={`${group.name}`}
        id={id}
        isGroup
        onSave={onSaveGroup}
        level={level}
        parentId={parentId}
        parentLevel={parentLevel}
        parentSettingsLink={parentSettingsLink}
        group={group}
      />,
      'p-0 side-modal',
    )
  }
  const editRolePermissions = (role: Role) => {
    openModal(
      `Edit ${Format.camelCase(level)} Role Permissions`,
      <EditPermissionsModal
        name={`${role.name}`}
        id={id}
        envId={envId}
        level={level}
        role={role}
      />,
      'p-0 side-modal',
    )
  }
  return (
    <div className='mt-4'>
      <Row>
        <h5>Manage Permissions</h5>
      </Row>
      <p className='fs-small lh-sm col-md-8 mb-4'>
        Flagsmith lets you manage fine-grained permissions for your projects and
        environments.{' '}
        <Button
          theme='text'
          href='https://docs.flagsmith.com/system-administration/rbac'
          target='_blank'
          className='fw-normal'
        >
          Learn about User Roles.
        </Button>
      </p>
      <Tabs
        urlParam='type'
        value={tab}
        onChange={setTab}
        theme='pill'
        history={history}
      >
        <TabItem tabLabel='Users'>
          {(() => {
            const users = organisationUsers.data ?? []
            const isLoading = organisationUsers.isLoading
            const permissionsByUserId = new Map(
              permissions?.map((p) => [p.user.id, p]),
            )
            const sortableUsers = decorateUsersForSort(users, (user) => {
              if (isOrgAdmin(user)) return 'Organisation Administrator'
              if (permissionsByUserId.get(user.id)?.admin) {
                return `${Format.camelCase(level)} Administrator`
              }
              return 'Regular User'
            })
            return (
              <div className='mt-4'>
                {isLoading && !users?.length && (
                  <div className='centered-container'>
                    <Loader />
                  </div>
                )}
                {!!users?.length && (
                  <div>
                    <FormGroup className='panel no-pad pl-2 pr-2 panel--nested'>
                      <div className={tabClassName}>
                        <PanelSearch
                          id='org-members-list'
                          title='Users'
                          className='panel--transparent'
                          items={sortableUsers}
                          itemHeight={64}
                          sorting={userTableSorting}
                          header={
                            <Row className='table-header'>
                              <Flex className='table-column px-3'>User</Flex>
                              <Flex className='table-column'>Role</Flex>
                              <div
                                style={{ width: '80px' }}
                                className='table-column text-center'
                              >
                                Action
                              </div>
                            </Row>
                          }
                          renderRow={(user) => {
                            const { email, first_name, id, last_name } = user
                            const orgAdmin = isOrgAdmin(user)
                            const onClick = () => {
                              if (!orgAdmin) {
                                editUserPermissions(user)
                              }
                            }
                            const matchingPermissions =
                              permissionsByUserId.get(id)

                            return (
                              <Row
                                onClick={onClick}
                                space
                                className={`list-item${
                                  orgAdmin ? '' : ' clickable'
                                }`}
                                key={id}
                              >
                                <Flex className='table-column px-3'>
                                  <div className='mb-1 font-weight-medium d-flex align-items-center gap-2'>
                                    <span>
                                      {`${first_name} ${last_name}`}{' '}
                                      {String(id) === String(currentUser?.id) &&
                                        '(You)'}
                                    </span>
                                    <InactiveMembershipChip user={user} />
                                  </div>
                                  <div className='list-item-subtitle'>
                                    {email}
                                  </div>
                                </Flex>
                                {orgAdmin ? (
                                  <Flex className='table-column fs-small lh-sm'>
                                    <Tooltip
                                      title={'Organisation Administrator'}
                                    >
                                      {
                                        'Organisation administrators have all permissions enabled.<br/>To change the role of this user, visit Organisation Settings.'
                                      }
                                    </Tooltip>
                                  </Flex>
                                ) : (
                                  <Flex
                                    onClick={onClick}
                                    className='table-column fs-small lh-sm'
                                  >
                                    {matchingPermissions &&
                                    matchingPermissions.admin
                                      ? `${Format.camelCase(
                                          level,
                                        )} Administrator`
                                      : 'Regular User'}
                                  </Flex>
                                )}
                                <div
                                  style={{ width: '80px' }}
                                  className='table-column d-flex justify-content-end'
                                >
                                  {!orgAdmin && (
                                    <UserAction
                                      userName={email}
                                      canEdit
                                      canRemove={false}
                                      canInspectPermissions={hasRbac}
                                      onEdit={() => editUserPermissions(user)}
                                      onRemove={() => {}}
                                      onInspectPermissions={() =>
                                        inspectUserPermissions(user)
                                      }
                                    />
                                  )}
                                </div>
                              </Row>
                            )
                          }}
                          renderNoResults={
                            <div>You have no users in this organisation.</div>
                          }
                          filterRow={(item: User, search: string) => {
                            const strToSearch = `${item.first_name} ${item.last_name} ${item.email}`
                            return (
                              strToSearch
                                .toLowerCase()
                                .indexOf(search.toLowerCase()) !== -1
                            )
                          }}
                        />
                      </div>

                      <div id='select-portal' />
                    </FormGroup>
                  </div>
                )}
              </div>
            )
          })()}
        </TabItem>
        <TabItem tabLabel='Groups'>
          <FormGroup className='panel no-pad pl-2 mt-4 pr-2 panel--nested'>
            <div className={tabClassName}>
              <UserGroupList
                noTitle
                orgId={`${organisation?.id ?? ''}`}
                projectId={level === 'project' ? id : undefined}
                onClick={(group: UserGroupSummary) =>
                  editGroupPermissions(group)
                }
              />
            </div>
          </FormGroup>
        </TabItem>
        {isEditRolePermission && (
          <TabItem tabLabel='Roles'>
            <PlanBasedAccess className='mt-4' feature={'RBAC'} theme='page'>
              <Row space className='mt-4'>
                <h5 className='m-b-0'>{roleTabTitle}</h5>
              </Row>
              <PanelSearch
                id='org-members-list'
                title={'Roles'}
                className='no-pad'
                items={roles}
                itemHeight={65}
                header={
                  <Row className='table-header px-3'>
                    <div
                      style={{
                        width: rolesWidths[0],
                      }}
                    >
                      Roles
                    </div>
                    <div
                      style={{
                        width: rolesWidths[1],
                      }}
                    >
                      Description
                    </div>
                  </Row>
                }
                renderRow={(role) => (
                  <Row
                    className='list-item clickable cursor-pointer'
                    key={role.id}
                  >
                    <Row
                      onClick={() => editRolePermissions(role)}
                      className='table-column px-3'
                      style={{
                        width: rolesWidths[0],
                      }}
                    >
                      {role.name}
                    </Row>
                    <Row
                      className='table-column px-3'
                      onClick={() => editRolePermissions(role)}
                      style={{
                        width: rolesWidths[1],
                      }}
                    >
                      {role.description}
                    </Row>
                  </Row>
                )}
                renderNoResults={
                  <Panel title={'Roles'} className='no-pad'>
                    <div className='search-list'>
                      <Row className='list-item p-3 text-muted'>
                        {`You currently have no roles.`}
                      </Row>
                    </div>
                  </Panel>
                }
                isLoading={false}
              />
            </PlanBasedAccess>
          </TabItem>
        )}
      </Tabs>
    </div>
  )
}

export default ConfigProvider(
  EditPermissions,
) as unknown as FC<EditPermissionsType>
