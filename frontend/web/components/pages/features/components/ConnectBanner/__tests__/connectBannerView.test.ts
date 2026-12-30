import {
  getConnectBannerView,
  LIVE_FOR_MS,
  SNOOZE_MS,
} from 'components/pages/features/components/ConnectBanner/connectBannerView'

const NOW = Date.parse('2026-12-29T12:00:00Z')
const evaluatedAgo = (ms: number) => new Date(NOW - ms).toISOString()

describe('getConnectBannerView', () => {
  it.each`
    firstEvaluatedAt                 | isError  | snoozedUntil       | dismissed | expected
    ${undefined}                     | ${false} | ${null}            | ${false}  | ${'none'}
    ${null}                          | ${true}  | ${null}            | ${false}  | ${'none'}
    ${null}                          | ${false} | ${null}            | ${false}  | ${'waiting'}
    ${null}                          | ${false} | ${NOW + SNOOZE_MS} | ${false}  | ${'none'}
    ${null}                          | ${false} | ${NOW}             | ${false}  | ${'waiting'}
    ${evaluatedAgo(0)}               | ${false} | ${null}            | ${false}  | ${'live'}
    ${evaluatedAgo(LIVE_FOR_MS - 1)} | ${false} | ${null}            | ${false}  | ${'live'}
    ${evaluatedAgo(LIVE_FOR_MS)}     | ${false} | ${null}            | ${false}  | ${'none'}
    ${evaluatedAgo(0)}               | ${false} | ${null}            | ${true}   | ${'none'}
    ${evaluatedAgo(0)}               | ${true}  | ${null}            | ${false}  | ${'none'}
  `(
    '$firstEvaluatedAt, error $isError, snoozed until $snoozedUntil, dismissed $dismissed → $expected',
    ({ dismissed, expected, firstEvaluatedAt, isError, snoozedUntil }) => {
      expect(
        getConnectBannerView({
          dismissed,
          firstEvaluatedAt,
          isError,
          now: NOW,
          snoozedUntil,
        }),
      ).toBe(expected)
    },
  )
})
