import { FC, ReactNode, useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useGetBuildVersionQuery } from 'common/services/useBuildVersion'
import { useGetOrganisationQuery } from 'common/services/useOrganisation'
import { useRouteContext } from 'components/providers/RouteContext'
import Utils from 'common/utils/utils'
import PageTitle from 'components/PageTitle'
import Tabs from 'components/navigation/TabMenu/Tabs'
import TabItem from 'components/navigation/TabMenu/TabItem'
import Constants from 'common/constants'
import { GeneralTab } from './tabs/general-tab'
import { BillingTab } from './tabs/BillingTab'
import { LicensingTab } from './tabs/LicensingTab'
import { CustomFieldsTab } from './tabs/CustomFieldsTab'
import { APIKeysTab } from './tabs/APIKeysTab'
import { WebhooksTab } from './tabs/WebhooksTab'
import { SSOTab } from './tabs/sso'
import EdgeServerTab, { isEdgeServerTabVisible } from './tabs/edge-server'
import Loader from 'components/Loader'

type OrganisationSettingsTab = {
  component: ReactNode
  isVisible: boolean
  key: string
  label: ReactNode
}

const OrganisationSettingsPage: FC = () => {
  const { organisationId } = useRouteContext()
  useGetBuildVersionQuery({})
  const paymentsEnabled = Utils.getFlagsmithHasFeature('payments_enabled')
  const isEnterprise = Utils.isEnterpriseImage()

  const {
    data: organisation,
    error,
    isLoading,
  } = useGetOrganisationQuery(
    { id: organisationId || 0 },
    { skip: !organisationId },
  )

  useEffect(() => {
    API.trackPage(Constants.pages.ORGANISATION_SETTINGS)
  }, [])

  // Back-compat: renamed tabs redirect so existing bookmarks and links land
  // in the right place (SAML became SSO; the API Keys tab became API Access
  // with the `keys` slug).
  const history = useHistory()
  const location = useLocation()
  useEffect(() => {
    const legacyTabs: Record<string, string> = {
      'api-keys': 'keys',
      'saml': 'sso',
    }
    const params = new URLSearchParams(location.search)
    const redirectTo = legacyTabs[params.get('tab') || '']
    if (redirectTo) {
      params.set('tab', redirectTo)
      history.replace(`${location.pathname}?${params.toString()}`)
    }
  }, [history, location])

  if (isLoading) {
    return (
      <div className='app-container container'>
        <PageTitle title='Organisation Settings' />
        <div className='text-center'>
          <Loader />
        </div>
      </div>
    )
  }

  if (error || !organisation) {
    return (
      <div className='app-container container'>
        <PageTitle title='Organisation Settings' />
        <div className='alert alert-danger mt-4 text-center'>
          Failed to load organisation settings. Please try again.
        </div>
      </div>
    )
  }

  const isAdmin = organisation.role === 'ADMIN'
  const isAWS = organisation.subscription?.payment_method === 'AWS_MARKETPLACE'

  if (!isAdmin) {
    return (
      <div className='app-container container'>
        <PageTitle title='Organisation Settings' />
        <div className='py-2'>You do not have permission to view this page</div>
      </div>
    )
  }

  const tabs: OrganisationSettingsTab[] = [
    {
      component: <GeneralTab organisation={organisation} />,
      isVisible: true,
      key: 'general',
      label: 'General',
    },
    {
      component: <BillingTab organisation={organisation} />,
      isVisible: paymentsEnabled && !isAWS,
      key: 'billing',
      label: 'Billing',
    },
    {
      component: <LicensingTab organisationId={organisation.id} />,
      isVisible: isEnterprise,
      key: 'licensing',
      label: 'Licensing',
    },
    {
      component: <CustomFieldsTab organisationId={organisation.id} />,
      isVisible: true,
      key: 'custom-fields',
      label: 'Custom Fields',
    },
    {
      component: <APIKeysTab organisationId={organisation.id} />,
      isVisible: true,
      key: 'keys',
      label: 'API Access',
    },
    {
      component: <EdgeServerTab organisationId={organisation.id} />,
      isVisible: isEdgeServerTabVisible(),
      key: 'edge-server',
      label: 'Edge Server',
    },
    {
      component: <WebhooksTab organisationId={organisation.id} />,
      isVisible: true,
      key: 'webhooks',
      label: 'Webhooks',
    },
    {
      component: <SSOTab organisationId={organisation.id} />,
      isVisible: true,
      key: 'sso',
      label: 'SSO',
    },
  ].filter(({ isVisible }) => isVisible)

  return (
    <div className='app-container container'>
      <PageTitle title='Organisation Settings' />
      <Tabs urlParam='tab' className='mt-0' uncontrolled hideNavOnSingleTab>
        {tabs.map(({ component, key, label }) => (
          <TabItem
            key={key}
            tabLabel={label}
            tabLabelString={key}
            data-test={key}
          >
            {component}
          </TabItem>
        ))}
      </Tabs>
    </div>
  )
}

export default OrganisationSettingsPage
