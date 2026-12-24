import { listedOrganisationId } from 'components/navigation/OrganisationProjectSwitcher/utils/listedOrganisation'

describe('listedOrganisationId', () => {
  it.each`
    pickedId     | currentId    | expected
    ${undefined} | ${1}         | ${1}
    ${2}         | ${1}         | ${2}
    ${undefined} | ${undefined} | ${undefined}
  `(
    'picked $pickedId, current $currentId: $expected',
    ({ currentId, expected, pickedId }) => {
      expect(listedOrganisationId(pickedId, currentId)).toBe(expected)
    },
  )
})
