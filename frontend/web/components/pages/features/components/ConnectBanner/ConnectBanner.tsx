import { FC } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import { CONNECT_SECTION_ID } from 'components/connect/connectSection'
import type { Environment } from 'common/types/responses'
import { useConnectBanner } from './useConnectBanner'

type ConnectBannerProps = {
  environment: Environment
}

const showConnectSection = () => {
  const section = document.getElementById(CONNECT_SECTION_ID)
  if (!section) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
  section.focus({ preventScroll: true })
}

// Until the app's first evaluation, points to the connect section below.
const ConnectBanner: FC<ConnectBannerProps> = ({ environment }) => {
  const view = useConnectBanner(environment)
  if (view !== 'waiting') return null

  return (
    <Banner
      type='warning'
      title='Your app isn’t connected yet'
      className='mb-4'
      action={
        <Button size='small' theme='outline' onClick={showConnectSection}>
          Show me how
        </Button>
      }
    >
      Finish setup in about 2 minutes. The steps are at the bottom of this page.
    </Banner>
  )
}

export default ConnectBanner
