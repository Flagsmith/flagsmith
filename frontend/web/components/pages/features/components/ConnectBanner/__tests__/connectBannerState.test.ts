import { getConnectBannerState } from 'components/pages/features/components/ConnectBanner/connectBannerState'

const waiting = { first_evaluated_at: null, first_evaluated_sdk_label: null }
const evaluated = {
  first_evaluated_at: '2026-12-10T10:00:00Z',
  first_evaluated_sdk_label: 'flagsmith-js-sdk',
}

describe('getConnectBannerState', () => {
  it.each`
    variant          | status       | isError  | hidden   | expected
    ${'single_page'} | ${waiting}   | ${false} | ${false} | ${'banner'}
    ${'single_page'} | ${waiting}   | ${false} | ${true}  | ${'strip'}
    ${'single_page'} | ${evaluated} | ${false} | ${false} | ${'none'}
    ${'single_page'} | ${evaluated} | ${false} | ${true}  | ${'none'}
    ${'single_page'} | ${undefined} | ${false} | ${false} | ${'none'}
    ${'single_page'} | ${undefined} | ${true}  | ${false} | ${'none'}
    ${'control'}     | ${waiting}   | ${false} | ${false} | ${'none'}
    ${null}          | ${waiting}   | ${false} | ${false} | ${'none'}
  `(
    'variant $variant, error $isError, hidden $hidden → $expected',
    ({ expected, hidden, isError, status, variant }) => {
      expect(getConnectBannerState({ hidden, isError, status, variant })).toBe(
        expected,
      )
    },
  )
})
