import {
  FALLBACK_FEATURE_NAME,
  getConnectFeatureName,
  isEnvironmentConnected,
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

describe('getConnectFeatureName', () => {
  it.each`
    flags                              | expected
    ${[]}                              | ${FALLBACK_FEATURE_NAME}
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
