import React, { FC } from 'react'
import cn from 'classnames'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'
import API from 'project/api'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetProjectQuery } from 'common/services/useProject'
import {
  useLazyGetSdkFlagsQuery,
  useLazyGetSdkIdentityQuery,
} from 'common/services/useSdk'
import { useRouteContext } from 'components/providers/RouteContext'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Row from 'components/base/grid/Row'
import { BodyText, HeadingText } from 'components/base/typography'
import Highlight from 'components/Highlight'
import Loader from 'components/Loader'
import { flagsByName, identityResult } from './tryItResult'

// Running a test is a real SDK evaluation, which marks the environment as
// integrated (environment.first_evaluated), so hide it until the project looks
// genuinely in use
const MIN_FLAGS_TO_SHOW_TRY_IT = 3

type TryItProps = {
  environmentId: string
  title: string
  totalFeatures?: number
  // Evaluates for this identity, with its traits, instead of the environment
  userId?: string
}

const TryIt: FC<TryItProps> = ({
  environmentId,
  title,
  totalFeatures,
  userId,
}) => {
  const { projectId } = useRouteContext()
  const { data: project, isError: projectError } = useGetProjectQuery(
    projectId ? { id: projectId } : skipToken,
  )
  const [getFlags, flags] = useLazyGetSdkFlagsQuery()
  const [getIdentity, identity] = useLazyGetSdkIdentityQuery()
  const result = userId ? identity : flags

  const visible =
    Utils.getFlagsmithHasFeature('try_it') &&
    (E2E || (totalFeatures ?? 0) >= MIN_FLAGS_TO_SHOW_TRY_IT)
  if (!visible) return null

  const output = userId
    ? identity.data && identityResult(identity.data)
    : flags.data && flagsByName(flags.data)
  const json = output && JSON.stringify(output, null, 2)

  const run = () => {
    if (!project) return
    API.trackEvent(Constants.events.TRY_IT)
    const sdkUrl = Utils.getSDKEndpoint(project)
    const request = userId
      ? getIdentity({
          environmentKey: environmentId,
          identifier: userId,
          sdkUrl,
        })
      : getFlags({ environmentKey: environmentId, sdkUrl })
    request
      .unwrap()
      .then(() => toast('Retrieved results'))
      .catch(() => undefined)
  }

  return (
    <div>
      <Row space>
        <div className='flex-fill'>
          <HeadingText className='mb-2' level={5}>
            Try it out
          </HeadingText>
          <BodyText size='sm'>{title}</BodyText>
        </div>
        <Button
          id='try-it-btn'
          disabled={!project || result.isFetching}
          onClick={run}
          size='small'
        >
          {json ? 'Test again' : 'Run test'}
        </Button>
      </Row>
      {(projectError || !projectId) && (
        <Banner className='mt-3' type='error'>
          Couldn't load the project, so the test can't run.
        </Banner>
      )}
      {result.isError && !result.isFetching && (
        <Banner className='mt-3' type='error'>
          Couldn't run the test. Try again.
        </Banner>
      )}
      {json && (
        <div
          id={result.isFetching ? undefined : 'try-it-results'}
          className={cn('mt-3', { 'opacity-50': result.isFetching })}
        >
          <Highlight forceExpanded className='json'>
            {json}
          </Highlight>
        </div>
      )}
      {result.isFetching && !json && (
        <div className='text-center'>
          <Loader />
        </div>
      )}
    </div>
  )
}

export default TryIt
