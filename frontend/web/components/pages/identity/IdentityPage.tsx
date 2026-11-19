import React, { FC, useEffect, useMemo, useState } from 'react'
import keyBy from 'lodash/keyBy'
import { skipToken } from '@reduxjs/toolkit/query'
import { useHistory, useRouteMatch } from 'react-router-dom'
import { useRouteContext } from 'components/providers/RouteContext'
import { getStore } from 'common/store'
import { getTags } from 'common/services/useTag'
import { useGetIdentityQuery } from 'common/services/useIdentity'
import {
  useGetIdentityFeatureStatesAllQuery,
  useGetIdentityFeatureStatesQuery,
} from 'common/services/useIdentityFeatureState'
import { useGetIdentitySegmentsQuery } from 'common/services/useIdentitySegment'
import { useFeatureListWithApiKey } from 'common/hooks/useFeatureListWithApiKey'
import { useProjectEnvironments } from 'common/hooks/useProjectEnvironments'
import useDebouncedSearch from 'common/useDebouncedSearch'
import API from 'project/api'
import AccountStore from 'common/stores/account-store'
import ConfigProvider from 'common/providers/ConfigProvider'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import Banner from 'components/base/Banner'
import IdentityTraits from 'components/IdentityTraits'
import { removeIdentity } from 'components/pages/IdentitiesPage'
import { useFeatureFilters } from 'components/pages/features/hooks/useFeatureFilters'
import {
  DeleteIdentitySection,
  IdentityCodeHelp,
  IdentityFeaturesPanel,
  IdentityPageHeader,
  IdentitySegmentsPanel,
} from './components'

type RouteParams = {
  environmentId: string
  id: string
}

const IdentityPage: FC = () => {
  const { environmentId, id } = useRouteMatch<RouteParams>().params
  const history = useHistory()
  const { projectId } = useRouteContext()
  const identitiesUrl = `/project/${projectId}/environment/${environmentId}/identities`

  const { filters, goToPage, handleFilterChange, page } =
    useFeatureFilters(history)
  const { project } = useProjectEnvironments(projectId!)
  const {
    data: featureList,
    isError: isFeatureListError,
    isFetching: isFetchingFeatures,
  } = useFeatureListWithApiKey(filters, page, environmentId, projectId, id)

  const { data: identity, isError: isIdentityError } = useGetIdentityQuery({
    environmentId,
    id,
  })
  const { data: overrides, isError: isOverridesError } =
    useGetIdentityFeatureStatesQuery({ environmentId, identityId: id })
  // What the identity actually receives, after segments and overrides
  const { data: resolvedStates, isError: isResolvedError } =
    useGetIdentityFeatureStatesAllQuery({
      environment: environmentId,
      user: id,
    })
  const overridesByFeature = useMemo(
    () => overrides && keyBy(overrides, (v) => v.feature),
    [overrides],
  )
  const resolvedByName = useMemo(
    () => resolvedStates && keyBy(resolvedStates, (v) => v.feature.name),
    [resolvedStates],
  )

  const [segmentsPage, setSegmentsPage] = useState(1)
  const { search, searchInput, setSearchInput } = useDebouncedSearch('')
  const {
    data: segments,
    isError: isSegmentsError,
    isFetching: isFetchingSegments,
  } = useGetIdentitySegmentsQuery(
    projectId
      ? {
          identity: id,
          page: segmentsPage,
          page_size: 10,
          projectId,
          q: search,
        }
      : skipToken,
  )

  useEffect(() => {
    if (projectId) getTags(getStore(), { projectId })
    API.trackPage(Constants.pages.USER)
    // eslint-disable-next-line
  }, [])

  const isError =
    isIdentityError ||
    isOverridesError ||
    isResolvedError ||
    isFeatureListError ||
    isSegmentsError

  if (isError) {
    return (
      <div className='app-container container'>
        <Banner type='error'>
          Failed to load this identity. Refresh the page to try again.
        </Banner>
      </div>
    )
  }

  if (
    !projectId ||
    !identity ||
    !featureList ||
    !overridesByFeature ||
    !resolvedByName
  ) {
    return (
      <div className='app-container container text-center'>
        <Loader />
      </div>
    )
  }

  const organisation = AccountStore.getOrganisation()

  return (
    <div className='app-container container'>
      <IdentityPageHeader
        identity={identity}
        environmentId={environmentId}
        showAliases={Utils.getIsEdge()}
      />
      <div className='row'>
        <div className='col-md-12'>
          <IdentityFeaturesPanel
            environmentId={environmentId}
            projectId={projectId}
            orgId={organisation?.id}
            identity={identity}
            projectFlags={featureList.results}
            environmentStates={featureList.environmentStates}
            overridesByFeature={overridesByFeature}
            resolvedByName={resolvedByName}
            paging={featureList.pagination}
            isLoading={isFetchingFeatures}
            filters={filters}
            page={page}
            onFilterChange={handleFilterChange}
            goToPage={goToPage}
            preselectedFeature={Utils.fromParam().flag}
          />
          {organisation?.persist_trait_data && (
            <IdentityTraits
              environmentId={environmentId}
              projectId={projectId}
              identityId={id}
              identityName={identity.identifier}
            />
          )}
          {segments ? (
            <IdentitySegmentsPanel
              environmentId={environmentId}
              projectId={projectId}
              segments={segments}
              isFetching={isFetchingSegments}
              search={searchInput}
              onSearchChange={setSearchInput}
              page={segmentsPage}
              onPageChange={setSegmentsPage}
            />
          ) : (
            <div className='text-center'>
              <Loader />
            </div>
          )}
        </div>
        <div className='col-md-12 mt-2'>
          <IdentityCodeHelp
            environmentId={environmentId}
            identityName={identity.identifier}
            // The list count is filter-aware but live; the project total is
            // unfiltered but cached.
            totalFeatures={Math.max(
              featureList.pagination.count,
              project?.total_features ?? 0,
            )}
          />
          <DeleteIdentitySection
            identitiesUrl={identitiesUrl}
            onDelete={() =>
              removeIdentity(id, identity.identifier, environmentId, () =>
                history.replace(identitiesUrl),
              )
            }
          />
        </div>
      </div>
    </div>
  )
}

export default ConfigProvider(IdentityPage)
