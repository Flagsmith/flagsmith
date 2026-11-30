import {
  isProjectListLoading,
  listedOrganisationId,
} from 'components/navigation/ProjectSwitcher/utils/listedOrganisation'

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

describe('isProjectListLoading', () => {
  it.each`
    organisationId | isFetching | hasCurrentData | expected
    ${undefined}   | ${false}   | ${false}       | ${true}
    ${1}           | ${true}    | ${false}       | ${true}
    ${1}           | ${true}    | ${true}        | ${false}
    ${1}           | ${false}   | ${false}       | ${false}
    ${1}           | ${false}   | ${true}        | ${false}
  `(
    'organisation $organisationId, fetching $isFetching, current data $hasCurrentData: $expected',
    ({ expected, hasCurrentData, isFetching, organisationId }) => {
      expect(
        isProjectListLoading({ hasCurrentData, isFetching, organisationId }),
      ).toBe(expected)
    },
  )
})
