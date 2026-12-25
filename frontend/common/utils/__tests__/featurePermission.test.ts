import { EnvironmentPermission } from 'common/types/permissions.types'
import {
  changeRequestsEnabled,
  getManageFeaturePermission,
} from 'common/utils/featurePermission'

describe('changeRequestsEnabled', () => {
  it.each`
    value        | expected
    ${0}         | ${true}
    ${2}         | ${true}
    ${null}      | ${false}
    ${undefined} | ${false}
  `('returns $expected for $value', ({ expected, value }) => {
    expect(changeRequestsEnabled(value)).toBe(expected)
  })
})

describe('getManageFeaturePermission', () => {
  it.each`
    isChangeRequest | expected
    ${true}         | ${EnvironmentPermission.CREATE_CHANGE_REQUEST}
    ${false}        | ${EnvironmentPermission.UPDATE_FEATURE_STATE}
  `('returns $expected', ({ expected, isChangeRequest }) => {
    expect(getManageFeaturePermission(isChangeRequest)).toBe(expected)
  })
})
