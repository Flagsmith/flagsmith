import React, { FC } from 'react'
import ProjectManageWidget from './ProjectManageWidget'
import ConfigProvider from 'common/providers/ConfigProvider'
import Project from 'common/project'
import { onPaymentLoad } from './modals/payment/onPaymentLoad'
import { useSession } from 'common/account/useSession'
import makeAsyncScriptLoader from 'react-async-script'
import { useRouteMatch } from 'react-router-dom'
import Utils from 'common/utils/utils'

interface RouteParams {
  organisationId: string
}

const ProjectsPage: FC = () => {
  const match = useRouteMatch<RouteParams>()
  return (
    <div className='app-container container'>
      <ProjectManageWidget
        organisationId={Utils.getOrganisationIdFromUrl(match)}
      />
    </div>
  )
}

const InnerComponent = ConfigProvider(ProjectsPage)
const WrappedPayment = Project.chargebee?.site
  ? makeAsyncScriptLoader('https://js.chargebee.com/v2/chargebee.js', {
      removeOnUnmount: true,
    })(InnerComponent)
  : InnerComponent
const ProjectsPageWithPayment: FC = (props) => {
  const { updateSubscription } = useSession()
  return (
    <WrappedPayment
      {...props}
      asyncScriptOnLoad={({ errored }: { errored?: boolean }) =>
        onPaymentLoad({ errored, onSubscribed: updateSubscription })
      }
    />
  )
}

export default ProjectsPageWithPayment
