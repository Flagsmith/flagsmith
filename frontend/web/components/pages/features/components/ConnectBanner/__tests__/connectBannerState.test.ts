import {
  getConnectBannerTone,
  getConnectBannerView,
  getCurlCommand,
} from 'components/pages/features/components/ConnectBanner/connectBannerState'

describe('getConnectBannerView', () => {
  it.each`
    variant          | firstEvaluation | isError  | collapsed | dismissed | connectedThisVisit | expected
    ${'single_page'} | ${'listening'}  | ${false} | ${false}  | ${false}  | ${false}           | ${{ collapsed: false, justEvaluated: false, status: 'waiting' }}
    ${'single_page'} | ${'listening'}  | ${false} | ${true}   | ${false}  | ${false}           | ${{ collapsed: true, justEvaluated: false, status: 'waiting' }}
    ${'single_page'} | ${'connected'}  | ${false} | ${false}  | ${false}  | ${true}            | ${{ collapsed: false, justEvaluated: true, status: 'connected' }}
    ${'single_page'} | ${'connected'}  | ${false} | ${false}  | ${false}  | ${false}           | ${{ collapsed: false, justEvaluated: false, status: 'connected' }}
    ${'single_page'} | ${'connected'}  | ${false} | ${true}   | ${false}  | ${false}           | ${{ collapsed: true, justEvaluated: false, status: 'connected' }}
    ${'single_page'} | ${'connected'}  | ${false} | ${false}  | ${true}   | ${false}           | ${{ collapsed: false, justEvaluated: false, status: 'none' }}
    ${'single_page'} | ${'listening'}  | ${false} | ${false}  | ${true}   | ${false}           | ${{ collapsed: false, justEvaluated: false, status: 'none' }}
    ${'single_page'} | ${'unknown'}    | ${false} | ${false}  | ${false}  | ${false}           | ${{ collapsed: false, justEvaluated: false, status: 'none' }}
    ${'single_page'} | ${'listening'}  | ${true}  | ${false}  | ${false}  | ${false}           | ${{ collapsed: false, justEvaluated: false, status: 'none' }}
    ${'control'}     | ${'listening'}  | ${false} | ${false}  | ${false}  | ${false}           | ${{ collapsed: false, justEvaluated: false, status: 'none' }}
    ${null}          | ${'listening'}  | ${false} | ${false}  | ${false}  | ${false}           | ${{ collapsed: false, justEvaluated: false, status: 'none' }}
  `(
    'variant $variant, $firstEvaluation, error $isError, collapsed $collapsed, dismissed $dismissed, this visit $connectedThisVisit → $expected.status',
    ({
      collapsed,
      connectedThisVisit,
      dismissed,
      expected,
      firstEvaluation,
      isError,
      variant,
    }) => {
      expect(
        getConnectBannerView({
          collapsed,
          connectedThisVisit,
          dismissed,
          firstEvaluation,
          isError,
          variant,
        }),
      ).toEqual(expected)
    },
  )
})

describe('getCurlCommand', () => {
  it('puts the key in the header and calls the flags endpoint', () => {
    expect(
      getCurlCommand('abc', 'https://edge.api.flagsmith.com/api/v1/'),
    ).toBe(
      'curl -H "X-Environment-Key: abc" https://edge.api.flagsmith.com/api/v1/flags/',
    )
  })
})

describe('getConnectBannerTone', () => {
  it.each`
    status         | expected
    ${'waiting'}   | ${'warning'}
    ${'connected'} | ${'success'}
  `('$status → $expected', ({ expected, status }) => {
    expect(getConnectBannerTone(status)).toBe(expected)
  })
})
