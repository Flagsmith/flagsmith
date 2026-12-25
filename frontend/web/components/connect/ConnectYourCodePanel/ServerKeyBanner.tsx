import React, { FC } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import { ServerSideKey } from 'components/connect/hooks/useServerSideKey'

type ServerKeyBannerProps = {
  serverSideKey: ServerSideKey
}

// Above the snippet, so it is read before the placeholder is copied.
const ServerKeyBanner: FC<ServerKeyBannerProps> = ({ serverSideKey }) => {
  if (serverSideKey.status === 'error') {
    return (
      <Banner
        type='error'
        title="We couldn't get your server-side key"
        className='mb-2'
        action={
          <Button size='small' theme='outline' onClick={serverSideKey.retry}>
            Retry
          </Button>
        }
      >
        Try again, or find it in SDK keys.
      </Banner>
    )
  }
  return (
    <Banner
      type='warning'
      title='This SDK needs a server-side key'
      className='mb-2'
      action={
        serverSideKey.canCreate && (
          <Button
            size='small'
            theme='outline'
            isLoading={serverSideKey.creating}
            onClick={serverSideKey.create}
          >
            Create key
          </Button>
        )
      }
    >
      {serverSideKey.canCreate
        ? 'Create one and the snippet fills it in. Keep it on your server.'
        : 'Ask an environment admin to create one in SDK keys.'}
    </Banner>
  )
}

export default ServerKeyBanner
