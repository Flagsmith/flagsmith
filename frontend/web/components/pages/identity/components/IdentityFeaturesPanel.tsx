import FormGroup from 'components/base/grid/FormGroup'
import React, { FC } from 'react'
import {
  FeatureState,
  Identity,
  IdentityFeatureState,
  Res,
} from 'common/types/responses'
import { FilterState } from 'common/types/featureFilters'
import FeatureFilters from 'components/feature-page/FeatureFilters'
import FeatureOverrideRow from 'components/feature-override/FeatureOverrideRow'
import InfoMessage from 'components/InfoMessage'
import JSONReference from 'components/JSONReference'
import PanelSearch from 'components/PanelSearch'
import { getRowFeatureState } from 'components/pages/identity/rowFeatureState'

type IdentityFeaturesPanelProps = {
  environmentId: string
  projectId: number
  orgId?: number
  identity: Identity
  // The route's id: a core identity's id, or an edge identity's uuid.
  identityId: string
  featureList: Res['featureList']
  overridesByFeature: Record<number, FeatureState>
  resolvedByName: Record<string, IdentityFeatureState>
  isFetching: boolean
  filters: FilterState
  page: number
  onFilterChange: (updates: Partial<FilterState>) => void
  goToPage: (page: number) => void
  preselectedFeature?: string
}

export const IdentityFeaturesPanel: FC<IdentityFeaturesPanelProps> = ({
  environmentId,
  featureList: { environmentStates, pagination: paging, results: projectFlags },
  filters,
  goToPage,
  identity,
  identityId,
  isFetching,
  onFilterChange,
  orgId,
  overridesByFeature,
  page,
  preselectedFeature,
  projectId,
  resolvedByName,
}) => (
  <FormGroup>
    <PanelSearch
      id='user-features-list'
      className='no-pad overflow-visible'
      itemHeight={70}
      title={
        <div>
          Features
          <div className='fw-normal mt-2 fs-medium'>
            <InfoMessage collapseId={'identity-priority'}>
              Overriding features here will take priority over any segment
              override. Any features that are not overridden for this user will
              fallback to any segment overrides or the environment defaults.
            </InfoMessage>
          </div>
        </div>
      }
      renderFooter={() => (
        <>
          <JSONReference
            showNamesButton
            className='mt-4 mx-2'
            title={'Features'}
            json={projectFlags}
          />
          <JSONReference
            className='mx-2'
            title={'Environment Feature States'}
            json={Object.values(environmentStates)}
          />
          <JSONReference
            className='mx-2'
            title={'Identity Feature States'}
            json={Object.values(overridesByFeature)}
          />
        </>
      )}
      header={
        <FeatureFilters
          value={{ ...filters, is_archived: filters.showArchived, page }}
          projectId={projectId}
          orgId={orgId}
          isLoading={isFetching}
          onChange={({ is_archived, value_search, ...next }) =>
            onFilterChange({
              ...next,
              showArchived: is_archived,
              value_search: value_search ?? '',
            })
          }
        />
      }
      isLoading={isFetching}
      items={projectFlags}
      renderRow={(projectFlag, i) => {
        const environmentState = environmentStates[projectFlag.id]
        if (!environmentState) return null
        const resolvedState = resolvedByName[projectFlag.name]
        return (
          <FeatureOverrideRow
            identity={identityId}
            environmentId={environmentId}
            identifier={identity.identifier}
            identityName={identity.identifier}
            shouldPreselect={projectFlag.name === preselectedFeature}
            toggleDataTest={`user-feature-switch-${i}${
              resolvedState?.enabled ? '-on' : '-off'
            }`}
            level='identity'
            valueDataTest={`user-feature-value-${i}`}
            projectFlag={projectFlag}
            dataTest={`user-feature-${i}`}
            overrideFeatureState={getRowFeatureState({
              environmentState,
              featureId: projectFlag.id,
              override: overridesByFeature[projectFlag.id],
              resolvedState,
            })}
            environmentFeatureState={environmentState}
          />
        )
      }}
      renderSearchWithNoResults
      paging={paging}
      nextPage={() => goToPage((paging?.currentPage || 1) + 1)}
      prevPage={() => goToPage((paging?.currentPage || 2) - 1)}
      goToPage={goToPage}
    />
  </FormGroup>
)
