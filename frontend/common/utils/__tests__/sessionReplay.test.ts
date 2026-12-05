import {
  DEFAULT_REPLAY_RULES,
  parseReplayRules,
  shouldRecordReplay,
} from 'common/utils/sessionReplay'

const now = new Date('2026-12-03T12:00:00Z').getTime()

describe('shouldRecordReplay', () => {
  it.each`
    pathname                               | dateJoined                | hasToken | expected
    ${'/'}                                 | ${undefined}              | ${false} | ${true}
    ${'/signup'}                           | ${undefined}              | ${false} | ${true}
    ${'/login'}                            | ${undefined}              | ${false} | ${true}
    ${'/oauth/google'}                     | ${undefined}              | ${false} | ${true}
    ${'/saml'}                             | ${undefined}              | ${false} | ${true}
    ${'/activate/abc/def'}                 | ${undefined}              | ${false} | ${true}
    ${'/signupfoo'}                        | ${undefined}              | ${false} | ${false}
    ${'/login-help'}                       | ${undefined}              | ${false} | ${false}
    ${'/password-reset/confirm/abc/def'}   | ${undefined}              | ${false} | ${false}
    ${'/invite/abc'}                       | ${undefined}              | ${false} | ${false}
    ${'/'}                                 | ${undefined}              | ${true}  | ${false}
    ${'/project/1/environment/a/features'} | ${'2026-12-01T12:00:00Z'} | ${true}  | ${true}
    ${'/getting-started'}                  | ${'2026-12-03T11:00:00Z'} | ${true}  | ${true}
    ${'/project/1/environment/a/features'} | ${'2026-11-26T12:00:00Z'} | ${true}  | ${true}
    ${'/project/1/environment/a/features'} | ${'2026-11-26T11:59:59Z'} | ${true}  | ${false}
    ${'/organisation/1/projects'}          | ${'2025-01-01T00:00:00Z'} | ${true}  | ${false}
    ${'/signup'}                           | ${'2025-01-01T00:00:00Z'} | ${true}  | ${false}
    ${'/project/1/environment/a/features'} | ${'not a date'}           | ${true}  | ${false}
  `(
    'returns $expected for $pathname (joined $dateJoined, token $hasToken)',
    ({ dateJoined, expected, hasToken, pathname }) => {
      expect(shouldRecordReplay({ dateJoined, hasToken, now, pathname })).toBe(
        expected,
      )
    },
  )
})

describe('shouldRecordReplay with remote rules', () => {
  const loggedOut = { dateJoined: undefined, hasToken: false, now }
  const newUser = { dateJoined: '2026-12-01T12:00:00Z', hasToken: true, now }

  it('records nothing when disabled', () => {
    const rules = parseReplayRules({ enabled: false })
    expect(
      shouldRecordReplay({ ...loggedOut, pathname: '/signup', rules }),
    ).toBe(false)
    expect(shouldRecordReplay({ ...newUser, pathname: '/', rules })).toBe(false)
  })

  it('records an added entry page', () => {
    const rules = parseReplayRules({ entryPages: ['/pricing'] })
    expect(
      shouldRecordReplay({ ...loggedOut, pathname: '/pricing', rules }),
    ).toBe(true)
    expect(
      shouldRecordReplay({ ...loggedOut, pathname: '/signup', rules }),
    ).toBe(false)
  })

  it('uses the configured new user window', () => {
    const rules = parseReplayRules({ newUserDays: 1 })
    expect(shouldRecordReplay({ ...newUser, pathname: '/', rules })).toBe(false)
  })
})

describe('parseReplayRules', () => {
  it.each`
    value                        | expected
    ${null}                      | ${DEFAULT_REPLAY_RULES}
    ${'not json'}                | ${DEFAULT_REPLAY_RULES}
    ${[]}                        | ${DEFAULT_REPLAY_RULES}
    ${{}}                        | ${DEFAULT_REPLAY_RULES}
    ${{ newUserDays: -1 }}       | ${DEFAULT_REPLAY_RULES}
    ${{ newUserDays: '3' }}      | ${DEFAULT_REPLAY_RULES}
    ${{ newUserDays: Infinity }} | ${DEFAULT_REPLAY_RULES}
    ${{ entryPages: ['/', 1] }}  | ${DEFAULT_REPLAY_RULES}
    ${{ enabled: 'no' }}         | ${DEFAULT_REPLAY_RULES}
    ${{ newUserDays: 3 }}        | ${{ ...DEFAULT_REPLAY_RULES, newUserDays: 3 }}
    ${{ enabled: false }}        | ${{ ...DEFAULT_REPLAY_RULES, enabled: false }}
    ${{ entryPagePrefixes: [] }} | ${{ ...DEFAULT_REPLAY_RULES, entryPagePrefixes: [] }}
  `('parses $value', ({ expected, value }) => {
    expect(parseReplayRules(value)).toEqual(expected)
  })
})
