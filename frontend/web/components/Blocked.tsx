import Utils from 'common/utils/utils'
import { useCurrentOrganisation } from 'common/hooks/useCurrentOrganisation'
import React, { FC } from 'react'
import ConfigProvider from 'common/providers/ConfigProvider'
// @ts-ignore
import Payment from './modals/payment'
import BlockedOrgInfo from './BlockedOrgInfo'

const Blocked = () => (
  <div className='fullscreen-container maintenance fullscreen-container__grey justify-content-center dark'>
    {!Utils.isSaas() ? (
      <div className='col-md-6 mt-5' id='sign-up'>
        <h1>Please get in touch</h1>
        <span className='h4'>
          Your organisation has been disabled. Please contact Flagsmith support
          at{' '}
          <a
            target='_blank'
            href='mailto:support@flagsmith.com'
            rel='noreferrer'
          >
            support@flagsmith.com
          </a>
          .
        </span>
        <BlockedOrgInfo />
      </div>
    ) : (
      <div className='col-md-8 mt-5' id='sign-up'>
        <BlockedPayment />
      </div>
    )}
  </div>
)

const BlockedPayment: FC = () => {
  const organisation = useCurrentOrganisation()
  return organisation ? (
    <Payment
      organisation={organisation}
      isDisableAccountText='Your organisation has been disabled. Please upgrade your plan or contact us:'
    />
  ) : null
}

export default ConfigProvider(Blocked)
