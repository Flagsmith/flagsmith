import React, { FC, useId, useState } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import ChipRadioGroup, { ChipRadioOption } from 'components/base/ChipRadioGroup'
import Link from 'components/base/link'
import { BodyText } from 'components/base/typography'
import Constants from 'common/constants'
import { useHasPermission } from 'common/providers/Permission'
import { EnvironmentPermission } from 'common/types/permissions.types'
import { useGetServersideEnvironmentKeysQuery } from 'common/services/useServersideEnvironmentKey'
import CodeCard from 'components/connect/CodeCard'
import StepHeading from 'components/connect/StepHeading'
import { SdkLang } from 'components/connect/sdkLangs'
import { getOfflineStepState } from './offlineStepState'

type OfflineTool = 'cli' | 'curl'

const TOOLS: ChipRadioOption<OfflineTool>[] = [
  { id: 'cli', label: 'CLI' },
  { id: 'curl', label: 'curl' },
]

const DEFENSIVE_CODING_URL =
  'https://docs.flagsmith.com/guides-and-examples/defensive-coding'

type OfflineStepProps = {
  lang: SdkLang
  environmentKey: string
  projectId: number
}

// Optional step 3: save the flags as defaults the app can fall back on. A
// client-side SDK uses the environment's flags; a server-side one the full
// environment document, which needs a server-side key.
const OfflineStep: FC<OfflineStepProps> = ({
  environmentKey,
  lang,
  projectId,
}) => {
  const [tool, setTool] = useState<OfflineTool>('cli')
  const [open, setOpen] = useState(false)
  const contentId = useId()
  const serverSide = lang.keyType === 'server'
  const admin = useHasPermission({
    id: environmentKey,
    level: 'environment',
    permission: EnvironmentPermission.ADMIN,
  })
  const keys = useGetServersideEnvironmentKeysQuery(
    { environmentId: environmentKey },
    { skip: !serverSide },
  )
  const serverKey = keys.data?.[0]?.key
  const state = getOfflineStepState({
    hasKey: !!serverKey,
    isAdmin: admin.permission,
    isError: keys.isError,
    isLoading: keys.isLoading || admin.isLoading,
    serverSide,
  })

  const renderBody = () => {
    if (state === 'error') {
      return (
        <Banner
          type='error'
          action={
            <Button size='small' theme='outline' onClick={keys.refetch}>
              Retry
            </Button>
          }
        >
          We couldn’t load this environment’s server-side keys.
        </Banner>
      )
    }
    if (state === 'no-key' || state === 'no-key-ask-admin') {
      return (
        <BodyText size='sm' muted>
          A server-side SDK needs a server-side key for this.{' '}
          {state === 'no-key' ? (
            <>
              Create one in{' '}
              <Link
                to={`/project/${projectId}/environment/${environmentKey}/settings`}
              >
                Environment settings
              </Link>
              .
            </>
          ) : (
            'Ask an environment admin to create one.'
          )}
        </BodyText>
      )
    }
    const code =
      state === 'client'
        ? Constants.codeHelp.OFFLINE_REMOTE(environmentKey)[tool]
        : Constants.codeHelp.OFFLINE_LOCAL(serverKey ?? '')[tool]
    return (
      <CodeCard
        compact
        loading={state === 'loading'}
        code={code.trim()}
        language='bash'
        copyLabel='Copy defaults command'
        headerLeft={
          <ChipRadioGroup
            aria-label='Tool'
            options={TOOLS}
            value={tool}
            onChange={setTool}
          />
        }
      />
    )
  }

  return (
    <div className='d-flex flex-column gap-3'>
      <div className='d-flex align-items-center justify-content-between gap-3'>
        <StepHeading step={3} optional>
          Optional: ship defaults so your app works offline
        </StepHeading>
        <Button
          size='small'
          theme='text'
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Hide' : 'Show ›'}
        </Button>
      </div>
      {open && (
        <div id={contentId} className='d-flex flex-column gap-3'>
          <BodyText size='sm' muted>
            Save your flags to a file your app falls back on if Flagsmith can’t
            be reached, for{' '}
            <Link href={DEFENSIVE_CODING_URL} target='_blank'>
              defensive coding
            </Link>{' '}
            and offline use.
            {!serverSide && ' Flags marked server-side only are left out.'}
          </BodyText>
          {renderBody()}
        </div>
      )}
    </div>
  )
}

export default OfflineStep
