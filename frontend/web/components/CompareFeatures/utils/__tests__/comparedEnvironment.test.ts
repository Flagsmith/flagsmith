import { makeEnvironment } from 'common/utils/__tests__/environmentFixture'
import { getComparedEnvironment } from 'components/CompareFeatures/utils/comparedEnvironment'

const production = makeEnvironment(1, 'Production')
const staging = makeEnvironment(2, 'Staging')

describe('getComparedEnvironment', () => {
  it.each`
    environments             | key          | expected
    ${[production, staging]} | ${'key-2'}   | ${staging}
    ${[production, staging]} | ${'key-9'}   | ${production}
    ${[production, staging]} | ${undefined} | ${production}
    ${[]}                    | ${'key-1'}   | ${undefined}
  `(
    'returns $expected.name for key $key',
    ({ environments, expected, key }) => {
      expect(getComparedEnvironment(environments, key)).toBe(expected)
    },
  )
})
