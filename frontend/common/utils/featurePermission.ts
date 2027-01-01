import { EnvironmentPermission } from 'common/types/permissions.types'

export const changeRequestsEnabled = (value: number | null | undefined) =>
  typeof value === 'number'

export const getManageFeaturePermission = (isChangeRequest: boolean) =>
  isChangeRequest
    ? EnvironmentPermission.CREATE_CHANGE_REQUEST
    : EnvironmentPermission.UPDATE_FEATURE_STATE
