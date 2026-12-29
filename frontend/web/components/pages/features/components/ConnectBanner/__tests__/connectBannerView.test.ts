import { getConnectBannerView } from 'components/pages/features/components/ConnectBanner/connectBannerView'

describe('getConnectBannerView', () => {
  it.each`
    firstEvaluatedAt          | isError  | expected
    ${undefined}              | ${false} | ${'none'}
    ${null}                   | ${true}  | ${'none'}
    ${null}                   | ${false} | ${'waiting'}
    ${'2026-12-29T12:00:00Z'} | ${false} | ${'none'}
  `(
    '$firstEvaluatedAt, error $isError → $expected',
    ({ expected, firstEvaluatedAt, isError }) => {
      expect(getConnectBannerView({ firstEvaluatedAt, isError })).toBe(expected)
    },
  )
})
