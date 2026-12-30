import { isCelebrating } from 'components/connect/hooks/celebration'

const base = {
  doneFor: null,
  environmentId: 1,
  landed: true,
  seenBefore: false,
  startedFor: null,
}

describe('isCelebrating', () => {
  it.each`
    case                                  | input                                  | expected
    ${'first evaluation, never seen'}     | ${{}}                                  | ${true}
    ${'no evaluation yet'}                | ${{ landed: false }}                   | ${false}
    ${'environment not loaded yet'}       | ${{ environmentId: null }}             | ${false}
    ${'seen in an earlier visit'}         | ${{ seenBefore: true }}                | ${false}
    ${'seen, but started in this visit'}  | ${{ seenBefore: true, startedFor: 1 }} | ${true}
    ${'started for another environment'}  | ${{ seenBefore: true, startedFor: 2 }} | ${false}
    ${'confetti finished'}                | ${{ doneFor: 1, startedFor: 1 }}       | ${false}
    ${'finished for another environment'} | ${{ doneFor: 2 }}                      | ${true}
  `('$case: $expected', ({ expected, input }) => {
    expect(isCelebrating({ ...base, ...input })).toBe(expected)
  })
})
