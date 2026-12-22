import { getOfflineStepState } from 'components/pages/features/components/FeaturesSDKIntegration/offlineStepState'

const base = {
  hasKey: false,
  isAdmin: false,
  isError: false,
  isLoading: false,
  serverSide: true,
}

describe('getOfflineStepState', () => {
  it.each`
    input                                   | expected
    ${{ isError: true, serverSide: false }} | ${'client'}
    ${{ isError: true, isLoading: true }}   | ${'loading'}
    ${{ isAdmin: true, isError: true }}     | ${'error'}
    ${{ hasKey: true }}                     | ${'ready'}
    ${{ isAdmin: true }}                    | ${'no-key'}
    ${{}}                                   | ${'no-key-ask-admin'}
  `('$input → $expected', ({ expected, input }) => {
    expect(getOfflineStepState({ ...base, ...input })).toBe(expected)
  })
})
