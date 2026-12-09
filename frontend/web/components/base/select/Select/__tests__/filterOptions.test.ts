import { filterOptions } from 'components/base/select/Select/filterOptions'

const OPTIONS = [
  { label: 'Production', value: 'prod' },
  { label: 'Staging', value: 'staging' },
  { label: 'Pre-production', value: 'preprod' },
]

describe('filterOptions', () => {
  it.each`
    query       | expected
    ${''}       | ${['prod', 'staging', 'preprod']}
    ${'   '}    | ${['prod', 'staging', 'preprod']}
    ${'prod'}   | ${['prod', 'preprod']}
    ${'STAG'}   | ${['staging']}
    ${' stag '} | ${['staging']}
    ${'dev'}    | ${[]}
  `('"$query" keeps $expected', ({ expected, query }) => {
    expect(filterOptions(OPTIONS, query).map((o) => o.value)).toEqual(expected)
  })
})
