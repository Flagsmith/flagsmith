import {
  getConnectFeatureName,
  getConnectFeatureQuery,
  getConnectFeatureStatus,
  isEnvironmentConnected,
  isSetupPending,
} from 'components/connect/connectSection'
import type { ProjectFlag } from 'common/types/responses'

const flag = (name: string): ProjectFlag => ({
  code_references_counts: [],
  created_date: '2026-01-01T00:00:00Z',
  default_enabled: false,
  group_owners: [],
  id: 1,
  initial_value: '',
  is_archived: false,
  is_num_identity_overrides_complete: true,
  is_server_key_only: false,
  metadata: [],
  multivariate_options: [],
  name,
  num_identity_overrides: null,
  num_segment_overrides: null,
  owners: [],
  project: 1,
  tags: [],
  type: 'STANDARD',
  uuid: 'flag-uuid',
})

describe('getConnectFeatureQuery', () => {
  it('asks for the oldest unarchived flag, with no search', () => {
    expect(getConnectFeatureQuery(7, 42)).toEqual({
      environmentId: '42',
      is_archived: false,
      page_size: 1,
      projectId: 7,
      sort_direction: 'ASC',
      sort_field: 'created_date',
    })
  })
})

describe('getConnectFeatureStatus', () => {
  it.each`
    hasData  | isError  | expected
    ${false} | ${false} | ${'loading'}
    ${false} | ${true}  | ${'error'}
    ${true}  | ${false} | ${'ready'}
    ${true}  | ${true}  | ${'ready'}
  `(
    'data $hasData, error $isError → $expected',
    ({ expected, hasData, isError }) => {
      expect(getConnectFeatureStatus({ hasData, isError })).toBe(expected)
    },
  )
})

describe('getConnectFeatureName', () => {
  it.each`
    flags                              | expected
    ${[]}                              | ${'my_flag'}
    ${[flag('show_demo_button')]}      | ${'show_demo_button'}
    ${[flag('first'), flag('second')]} | ${'first'}
  `('$expected', ({ expected, flags }) => {
    expect(getConnectFeatureName(flags)).toBe(expected)
  })
})

describe('isEnvironmentConnected', () => {
  it.each`
    status                                                                             | expected
    ${undefined}                                                                       | ${false}
    ${{ first_evaluated_at: null, first_evaluated_sdk_label: null }}                   | ${false}
    ${{ first_evaluated_at: '2026-12-28T10:00:00Z', first_evaluated_sdk_label: null }} | ${true}
  `('$status → $expected', ({ expected, status }) => {
    expect(isEnvironmentConnected(status)).toBe(expected)
  })
})

describe('isSetupPending', () => {
  it.each`
    status                                                                             | expected
    ${undefined}                                                                       | ${false}
    ${{ first_evaluated_at: null, first_evaluated_sdk_label: null }}                   | ${true}
    ${{ first_evaluated_at: '2026-12-28T10:00:00Z', first_evaluated_sdk_label: null }} | ${false}
  `('$status → $expected', ({ expected, status }) => {
    expect(isSetupPending(status)).toBe(expected)
  })
})
