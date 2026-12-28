import React, { FC } from 'react'
import { BodyText, HeadingText } from './base/typography'
import Link from './base/link'

const Maintenance: FC = () => (
  <div className='fullscreen-container dark bg-surface-default justify-content-center'>
    <div className='col-md-6 mt-5' id='sign-up'>
      <HeadingText className='mb-3' level={1}>
        Maintenance
      </HeadingText>
      <BodyText size='lg'>
        We are currently undergoing some scheduled maintenance of the admin
        site, this will not affect your application's feature flags. Check{' '}
        <Link href='https://x.com/getflagsmith' target='_blank'>
          @getflagsmith
        </Link>{' '}
        for updates.
      </BodyText>
      <BodyText className='mt-5' size='sm'>
        Sorry for the inconvenience, we will be back up and running shortly.
      </BodyText>
    </div>
  </div>
)

export default Maintenance
