import React, { FC } from 'react'
import ProjectManageWidget from './ProjectManageWidget'
import OrganisationProvider from 'common/providers/OrganisationProvider'
import Project from 'common/project'
import { onPaymentLoad } from './modals/payment/onPaymentLoad'
import makeAsyncScriptLoader from 'react-async-script'
import { useRouteMatch } from 'react-router-dom'
import Utils from 'common/utils/utils'

interface RouteParams {
  organisationId: string
}

const ProjectsPage: FC = () => {
  const match = useRouteMatch<RouteParams>()
  return (
    <OrganisationProvider id={Utils.getOrganisationIdFromUrl(match)}>
      {() => {
        return (
          <div className='app-container container'>
            <ProjectManageWidget
              organisationId={Utils.getOrganisationIdFromUrl(match)}
            />
          </div>
        )
      }}
    </OrganisationProvider>
  )
}

const WrappedPayment = Project.chargebee?.site
  ? makeAsyncScriptLoader('https://js.chargebee.com/v2/chargebee.js', {
      removeOnUnmount: true,
    })(ProjectsPage)
  : ProjectsPage
export default (props) => (
  <WrappedPayment {...props} asyncScriptOnLoad={onPaymentLoad} />
)
