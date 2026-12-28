import { isCelebrating } from 'components/connect/hooks/celebration'

const base = {
  done: false,
  environmentKey: 'env-1',
  landed: true,
  seenBefore: false,
  startedFor: null,
}

describe('isCelebrating', () => {
  it.each`
    case                                 | input                                        | expected
    ${'first evaluation, never seen'}    | ${{}}                                        | ${true}
    ${'no evaluation yet'}               | ${{ landed: false }}                         | ${false}
    ${'key not loaded yet'}              | ${{ environmentKey: '' }}                    | ${false}
    ${'seen in an earlier visit'}        | ${{ seenBefore: true }}                      | ${false}
    ${'seen, but started in this visit'} | ${{ seenBefore: true, startedFor: 'env-1' }} | ${true}
    ${'started for another environment'} | ${{ seenBefore: true, startedFor: 'env-2' }} | ${false}
    ${'confetti finished'}               | ${{ done: true, startedFor: 'env-1' }}       | ${false}
  `('$case: $expected', ({ expected, input }) => {
    expect(isCelebrating({ ...base, ...input })).toBe(expected)
  })
})
