import {
  filterByName,
  listState,
} from 'components/navigation/OrganisationProjectSwitcher/utils/listState'

const projects = [
  { id: 1, name: 'Billing' },
  { id: 2, name: 'Mobile app' },
  { id: 3, name: 'billing-v2' },
]

describe('filterByName', () => {
  it.each`
    search       | expected
    ${''}        | ${[1, 2, 3]}
    ${'billing'} | ${[1, 3]}
    ${' APP '}   | ${[2]}
    ${'web'}     | ${[]}
  `('"$search" matches $expected', ({ expected, search }) => {
    expect(filterByName(projects, search).map((v) => v.id)).toEqual(expected)
  })

  it('treats missing items as none', () => {
    expect(filterByName(undefined, 'a')).toEqual([])
  })
})

describe('listState', () => {
  it.each`
    isLoading | isError  | itemCount | matchCount | expected
    ${true}   | ${true}  | ${3}      | ${3}       | ${'loading'}
    ${false}  | ${true}  | ${0}      | ${0}       | ${'error'}
    ${false}  | ${false} | ${0}      | ${0}       | ${'empty'}
    ${false}  | ${false} | ${3}      | ${0}       | ${'no-results'}
    ${false}  | ${false} | ${3}      | ${2}       | ${'items'}
  `(
    'loading $isLoading, error $isError, $itemCount items, $matchCount matches: $expected',
    ({ expected, isError, isLoading, itemCount, matchCount }) => {
      expect(listState({ isError, isLoading, itemCount, matchCount })).toBe(
        expected,
      )
    },
  )
})
