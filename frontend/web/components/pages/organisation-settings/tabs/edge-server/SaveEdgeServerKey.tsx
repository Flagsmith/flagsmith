import { FC, useEffect, useState } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Input from 'components/base/forms/Input'
import Link from 'components/base/link/Link'
import Icon from 'components/icons/Icon'
import { setInterceptClose } from 'components/modals/base/ModalDefault'
import { useCopyFeedback } from 'components/pages/onboarding/hooks/useCopyFeedback'

const EDGE_SERVER_DOCS_URL =
  'https://docs.flagsmith.com/deployment-self-hosting/edge-server-enterprise'

const confirmKeyIsSaved = () =>
  new Promise<boolean>((resolve) => {
    openConfirm({
      body: 'Please confirm you have a copy of the key prior to closing.',
      noText: 'Cancel',
      onNo: () => resolve(false),
      onYes: () => resolve(true),
      title: 'Confirm saved key',
      yesText: 'Confirm',
    })
  })

type SaveEdgeServerKeyProps = {
  fullKey: string
}

const SaveEdgeServerKey: FC<SaveEdgeServerKeyProps> = ({ fullKey }) => {
  const { copied, copy } = useCopyFeedback()
  // openConfirm replaces the global closeModal and never puts it back. Without
  // this, Done stops working once someone cancels the confirm.
  const [closeKeyModal] = useState(() => closeModal)

  useEffect(() => {
    setInterceptClose(confirmKeyIsSaved)
    return () => setInterceptClose(null)
  }, [])

  return (
    <div className='p-4'>
      <Banner type='success' className='mb-3'>
        Your key has been created. Copy it now, we do not store it.
      </Banner>
      <Input
        aria-label='Edge Server key'
        className='full-width'
        inputClassName='font-monospace'
        readOnly
        value={fullKey}
      />
      <Button className='w-100 mt-3' onClick={() => copy(fullKey)}>
        <span
          className='d-inline-flex align-items-center gap-2'
          aria-live='polite'
        >
          <Icon name='copy' width={16} />
          {copied ? 'Copied' : 'Copy Key'}
        </span>
      </Button>
      <p className='mt-3 mb-0'>
        Set it as <code>proxy_key</code> in the server&apos;s settings.{' '}
        <Link href={EDGE_SERVER_DOCS_URL} target='_blank'>
          Edge Server docs
        </Link>
      </p>
      <div className='text-right mt-4'>
        <Button theme='secondary' onClick={closeKeyModal}>
          Done
        </Button>
      </div>
    </div>
  )
}

export default SaveEdgeServerKey
