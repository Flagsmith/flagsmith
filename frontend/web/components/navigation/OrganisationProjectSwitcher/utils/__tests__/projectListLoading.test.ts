import { isProjectListLoading } from 'components/navigation/OrganisationProjectSwitcher/utils/projectListLoading'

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
