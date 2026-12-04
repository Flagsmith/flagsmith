import Loader from 'components/Loader'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import React, { FC, useEffect } from 'react'
import { useHistory, useRouteMatch } from 'react-router-dom'
import { useRouteContext } from 'components/providers/RouteContext'
import { getTags } from 'common/services/useTag'
import { useProjectEnvironments } from 'common/hooks/useProjectEnvironments'
import API from 'project/api'
import { useCurrentOrganisation } from 'common/hooks/useCurrentOrganisation'
import ConfigProvider from 'common/providers/ConfigProvider'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import Banner from 'components/base/Banner'
import IdentityTraits from 'components/IdentityTraits'
import { removeIdentity } from 'components/pages/IdentitiesPage'
import {
  DeleteIdentitySection,
  IdentityCodeHelp,
  IdentityFeaturesPanel,
  IdentityPageHeader,
  IdentitySegmentsPanel,
} from './components'
import { useIdentityFeatureStates } from './hooks/useIdentityFeatureStates'
import { useIdentitySegments } from './hooks/useIdentitySegments'
import { useIdentityFeatureList } from './hooks/useIdentityFeatureList'

type RouteParams = {
  environmentId: string
  id: string
}

const IdentityPage: FC = () => {
  const dispatch = useAppDispatch()
  const { environmentId, id } = useRouteMatch<RouteParams>().params
  const history = useHistory()
  const organisation = useCurrentOrganisation()
  const { projectId } = useRouteContext()
  const identitiesUrl = `/project/${projectId}/environment/${environmentId}/identities`

  const { project } = useProjectEnvironments(projectId!)
  const features = useIdentityFeatureList(environmentId, projectId, id)
  const { identity, isError, overridesByFeature, resolvedByName } =
    useIdentityFeatureStates(environmentId, id)
  const segments = useIdentitySegments(id, projectId)

  useEffect(() => {
    if (projectId) getTags({ dispatch }, { projectId })
    API.trackPage(Constants.pages.USER)
    // eslint-disable-next-line
  }, [])

  if (isError || features.isError || segments.isError) {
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
    !features.featureList ||
    !overridesByFeature ||
    !resolvedByName
  ) {
    return (
      <div className='app-container container text-center'>
        <Loader />
      </div>
    )
  }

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
            featureList={features.featureList}
            filters={features.filters}
            page={features.page}
            isFetching={features.isFetching}
            onFilterChange={features.onFilterChange}
            goToPage={features.goToPage}
            environmentId={environmentId}
            projectId={projectId}
            orgId={organisation?.id}
            identity={identity}
            identityId={id}
            overridesByFeature={overridesByFeature}
            resolvedByName={resolvedByName}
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
          <IdentitySegmentsPanel
            segments={segments.segments}
            isFetching={segments.isFetching}
            search={segments.search}
            onSearchChange={segments.onSearchChange}
            page={segments.page}
            onPageChange={segments.onPageChange}
            environmentId={environmentId}
            projectId={projectId}
          />
        </div>
        <div className='col-md-12 mt-2'>
          <IdentityCodeHelp
            environmentId={environmentId}
            identityName={identity.identifier}
            // The list count is filter-aware but live; the project total is
            // unfiltered but cached.
            totalFeatures={Math.max(
              features.featureList.pagination.count,
              project?.total_features ?? 0,
            )}
          />
          <DeleteIdentitySection
            identitiesUrl={identitiesUrl}
            onDelete={() =>
              removeIdentity(
                dispatch,
                id,
                identity.identifier,
                environmentId,
                () => history.replace(identitiesUrl),
              )
            }
          />
        </div>
      </div>
    </div>
  )
}

export default ConfigProvider(IdentityPage)
