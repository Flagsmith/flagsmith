import {
  getConnectBannerStatus,
  getConnectBannerView,
} from 'components/pages/features/components/ConnectBanner/connectBannerState'

describe('getConnectBannerStatus', () => {
  it.each`
    variant          | firstEvaluation | isError  | dismissed | expected
    ${'single_page'} | ${'listening'}  | ${false} | ${false}  | ${'waiting'}
    ${'single_page'} | ${'connected'}  | ${false} | ${false}  | ${'connected'}
    ${'single_page'} | ${'connected'}  | ${false} | ${true}   | ${'none'}
    ${'single_page'} | ${'listening'}  | ${false} | ${true}   | ${'none'}
    ${'single_page'} | ${'unknown'}    | ${false} | ${false}  | ${'none'}
    ${'single_page'} | ${'listening'}  | ${true}  | ${false}  | ${'none'}
    ${'control'}     | ${'listening'}  | ${false} | ${false}  | ${'none'}
    ${null}          | ${'listening'}  | ${false} | ${false}  | ${'none'}
  `(
    '$variant, $firstEvaluation, error $isError, dismissed $dismissed → $expected',
    ({ dismissed, expected, firstEvaluation, isError, variant }) => {
      expect(
        getConnectBannerStatus({
          dismissed,
          firstEvaluation,
          isError,
          variant,
        }),
      ).toBe(expected)
    },
  )
})

describe('getConnectBannerView', () => {
  it.each`
    status         | hiddenThisVisit | liveVisits | expected
    ${'none'}      | ${false}        | ${0}       | ${'none'}
    ${'waiting'}   | ${false}        | ${0}       | ${'waiting'}
    ${'waiting'}   | ${true}         | ${0}       | ${'none'}
    ${'connected'} | ${false}        | ${0}       | ${'live'}
    ${'connected'} | ${false}        | ${1}       | ${'live'}
    ${'connected'} | ${false}        | ${2}       | ${'none'}
    ${'connected'} | ${true}         | ${0}       | ${'live'}
  `(
    '$status, hidden $hiddenThisVisit, $liveVisits visits → $expected',
    ({ expected, hiddenThisVisit, liveVisits, status }) => {
      expect(
        getConnectBannerView({ hiddenThisVisit, liveVisits, status }),
      ).toBe(expected)
    },
  )
})
