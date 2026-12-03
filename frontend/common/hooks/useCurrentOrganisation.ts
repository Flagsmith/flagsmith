import { useSelector } from 'react-redux'
import { getStore, StoreStateType } from 'common/store'
import { organisationService } from 'common/services/useOrganisation'
import { Organisation } from 'common/types/responses'

const selectOrganisations =
  organisationService.endpoints.getOrganisations.select({})

const selectCurrentOrganisation = (
  state: StoreStateType,
): Organisation | undefined => {
  const id = state.selectedOrganisation.id
  return selectOrganisations(state).data?.results.find((org) => org.id === id)
}

export const getCurrentOrganisation = (): Organisation | undefined =>
  selectCurrentOrganisation(getStore().getState())

export const isOrganisationAdmin = (organisation?: Organisation): boolean =>
  organisation?.role === 'ADMIN'

export const useCurrentOrganisation = (): Organisation | undefined =>
  useSelector(selectCurrentOrganisation)

export const useIsOrganisationAdmin = (): boolean =>
  isOrganisationAdmin(useCurrentOrganisation())
