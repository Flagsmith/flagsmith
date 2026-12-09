import { panelStatus } from 'components/base/select/Select/panelStatus'

describe('panelStatus', () => {
  it.each`
    isLoading | total | shown | expected
    ${true}   | ${0}  | ${0}  | ${'loading'}
    ${true}   | ${3}  | ${3}  | ${'loading'}
    ${false}  | ${0}  | ${0}  | ${'empty'}
    ${false}  | ${3}  | ${0}  | ${'no-match'}
    ${false}  | ${3}  | ${2}  | ${'options'}
  `(
    'loading $isLoading, $shown of $total shown: $expected',
    ({ expected, isLoading, shown, total }) => {
      expect(panelStatus(isLoading, total, shown)).toBe(expected)
    },
  )
})
