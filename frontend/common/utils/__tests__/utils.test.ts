// These stores pull in `window` globals (via the flux dispatcher) that
// aren't available under the jest `node` test environment, so they're
// mocked out to allow `common/utils/utils` to load for real.
jest.mock('common/hooks/useCurrentProject', () => ({
  getCurrentProject: () => undefined,
}))
jest.mock('common/hooks/useCurrentUser', () => ({
  getCurrentUser: () => undefined,
}))
jest.mock('common/hooks/useCurrentOrganisation', () => ({
  getActiveOrganisationPlan: () => undefined,
  getCurrentOrganisation: () => undefined,
  getOrganisationPlans: () => [],
}))
jest.mock('common/store', () => ({
  getStore: () => ({ getState: () => ({}) }),
}))
jest.mock('@flagsmith/flagsmith', () => ({
  getValue: (_key: string, opts: { fallback: unknown }) => opts.fallback,
}))

import Utils from 'common/utils/utils'
import { SegmentCondition } from 'common/types/responses'

const buildRule = (overrides: Partial<SegmentCondition>): SegmentCondition => ({
  operator: 'EQUAL',
  property: 'trait',
  value: '',
  ...overrides,
})

describe('validateRule', () => {
  it('returns false for a falsy rule', () => {
    expect(Utils.validateRule(undefined as unknown as SegmentCondition)).toBe(
      false,
    )
  })

  it('returns true for a rule marked as deleted regardless of its value', () => {
    const rule = buildRule({
      delete: true,
      operator: 'MODULO',
      value: undefined as unknown as string,
    })
    expect(() => Utils.validateRule(rule)).not.toThrow()
    expect(Utils.validateRule(rule)).toBe(true)
  })

  describe('does not throw and returns false when value is missing', () => {
    it.each<[string, SegmentCondition['value']]>([
      ['undefined', undefined as unknown as string],
      ['null', null],
      ['empty string', ''],
    ])('MODULO with %s value', (_label, value) => {
      const rule = buildRule({ operator: 'MODULO', value })
      expect(() => Utils.validateRule(rule)).not.toThrow()
      expect(Utils.validateRule(rule)).toBe(false)
    })

    it.each<[string, SegmentCondition['value']]>([
      ['undefined', undefined as unknown as string],
      ['null', null],
      ['empty string', ''],
    ])('semver operator with %s value', (_label, value) => {
      const rule = buildRule({ operator: 'GREATER_THAN:semver', value })
      expect(() => Utils.validateRule(rule)).not.toThrow()
      expect(Utils.validateRule(rule)).toBe(false)
    })
  })

  it('does not throw when value is a non-string type for MODULO', () => {
    const rule = buildRule({ operator: 'MODULO', value: true })
    expect(() => Utils.validateRule(rule)).not.toThrow()
    expect(Utils.validateRule(rule)).toBe(false)
  })

  it('does not throw when value is a non-string type for a semver operator', () => {
    const rule = buildRule({ operator: 'GREATER_THAN:semver', value: true })
    expect(() => Utils.validateRule(rule)).not.toThrow()
    expect(Utils.validateRule(rule)).toBe(false)
  })

  it('is valid for a hideValue operator (e.g. IS_SET) even with a null value', () => {
    const rule = buildRule({ operator: 'IS_SET', value: null })
    expect(() => Utils.validateRule(rule)).not.toThrow()
    expect(Utils.validateRule(rule)).toBe(true)
  })

  it('validates a correct MODULO value', () => {
    const rule = buildRule({ operator: 'MODULO', value: '2|1' })
    expect(Utils.validateRule(rule)).toBe(true)
  })

  it('validates a correct semver value', () => {
    const rule = buildRule({
      operator: 'GREATER_THAN:semver',
      value: '1.0.0:semver',
    })
    expect(Utils.validateRule(rule)).toBe(true)
  })

  it('rejects an invalid semver value', () => {
    const rule = buildRule({
      operator: 'GREATER_THAN:semver',
      value: 'not-a-version',
    })
    expect(Utils.validateRule(rule)).toBe(false)
  })
})

describe('getPlanPermission', () => {
  beforeEach(() => {
    jest.spyOn(Utils, 'isEnterpriseImage').mockReturnValue(false)
    jest.spyOn(Utils, 'isSaas').mockReturnValue(true)
  })
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ['scale-up', 'AUDIT', true],
    ['enterprise', 'AUDIT', true],
    ['start-up', 'AUDIT', false],
    ['free', 'AUDIT', false],
    ['enterprise', 'SCIM', true],
    ['scale-up', 'SCIM', false],
  ] as const)(
    'hardcoded features: plan=%s feature=%s => %s',
    (plan, feature, expected) => {
      expect(Utils.getPlanPermission(plan, feature)).toBe(expected)
    },
  )
})

describe('sanitiseDiffString', () => {
  it.each([
    [null, ''],
    [undefined, ''],
    ['', '""'],
    ['small', 'small'],
    [0, '0'],
    [false, 'false'],
  ])('formats %p as %p', (value, expected) => {
    expect(Utils.sanitiseDiffString(value)).toBe(expected)
  })

  it('formats an array of objects as indented JSON', () => {
    const rulesData = [
      {
        conditions: [{ operator: 'EQUAL', property: 'age', value: '19' }],
        rules: [],
        type: 'ALL',
      },
    ]

    expect(Utils.sanitiseDiffString(rulesData)).toBe(
      JSON.stringify(rulesData, null, 2),
    )
  })

  it('formats an object as indented JSON', () => {
    expect(Utils.sanitiseDiffString({ a: 1 })).toBe('{\n  "a": 1\n}')
  })
})
