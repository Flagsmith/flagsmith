import { getFlagLoadState } from 'components/pages/onboarding/hooks/flagLoadState'

describe('getFlagLoadState', () => {
  it.each`
    flagsFailed | statesFailed | isError  | retry
    ${false}    | ${false}     | ${false} | ${null}
    ${true}     | ${false}     | ${true}  | ${'flags'}
    ${false}    | ${true}      | ${true}  | ${'states'}
    ${true}     | ${true}      | ${true}  | ${'flags'}
  `(
    'flags failed $flagsFailed, states failed $statesFailed → $retry',
    ({ flagsFailed, isError, retry, statesFailed }) => {
      expect(getFlagLoadState(flagsFailed, statesFailed)).toEqual({
        isError,
        retry,
      })
    },
  )
})
