import { shouldRecordReplay } from 'common/utils/sessionReplay'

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
