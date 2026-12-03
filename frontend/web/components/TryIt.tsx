import { E2E } from 'common/utils/e2e'
import Loader from './Loader'
import API from 'project/api'
import { toast } from 'project/toast'
import React, { FC, useState } from 'react'
import Highlight from './Highlight'
import ConfigProvider from 'common/providers/ConfigProvider'
import Constants from 'common/constants'
import Project from 'common/project'
import Utils from 'common/utils/utils'
import { getCurrentProject } from 'common/hooks/useCurrentProject'
import { FlagsmithValue } from 'common/types/responses'
import Button from './base/forms/Button'
import Flex from './base/grid/Flex'
import FormGroup from './base/grid/FormGroup'
import Row from './base/grid/Row'

// Running a test is a real SDK evaluation, which marks the environment as
// integrated (environment.first_evaluated), so hide it until the project looks
// genuinely in use.
export const MIN_FLAGS_TO_SHOW_TRY_IT = 3

type SDKFlag = {
  enabled: boolean
  feature: { name: string }
  feature_state_value: FlagsmithValue
}

type SDKTrait = {
  trait_key: string
  trait_value: FlagsmithValue
}

type FlagResult = { enabled: boolean; value: FlagsmithValue }

type TryItProps = {
  environmentId: string
  title?: string
  totalFeatures?: number
  userId?: string
}

const toFlagResults = (flags: SDKFlag[]) => {
  const results: Record<string, FlagResult> = {}
  flags.forEach(({ enabled, feature, feature_state_value }) => {
    results[feature.name] = { enabled, value: feature_state_value }
  })
  return results
}

const TryIt: FC<TryItProps> = ({
  environmentId,
  title,
  totalFeatures,
  userId,
}) => {
  const [data, setData] = useState<string>()
  const [isLoading, setIsLoading] = useState<boolean>()

  const request = () => {
    setIsLoading(true)
    API.trackEvent(Constants.events.TRY_IT)

    // getSDKEndpoint falls back to Project.api without a current project.
    const project = getCurrentProject()
    const sdkEndpoint = project ? Utils.getSDKEndpoint(project) : Project.api
    const url = userId
      ? `${sdkEndpoint}identities/?identifier=${encodeURIComponent(userId)}`
      : `${sdkEndpoint}flags/`
    const options = {
      headers: { 'X-Environment-Key': environmentId },
    }

    fetch(url, options)
      .then((res) => res.json())
      .then((response) => {
        let result: Record<string, unknown>
        if (userId) {
          const flags: SDKFlag[] = response.flags
          const traits: SDKTrait[] = response.traits
          const traitResults: Record<string, FlagsmithValue> = {}
          traits.forEach(({ trait_key, trait_value }) => {
            traitResults[trait_key] = trait_value
          })
          result = { features: toFlagResults(flags), traits: traitResults }
        } else {
          const flags: SDKFlag[] = response
          result = toFlagResults(flags)
        }
        setData(JSON.stringify(result, null, 2))
        setIsLoading(false)
        toast('Retrieved results')
      })
  }

  return Utils.getFlagsmithHasFeature('try_it') &&
    (E2E || (totalFeatures || 0) >= MIN_FLAGS_TO_SHOW_TRY_IT) ? (
    <div>
      <Row space>
        <Flex className='align-items-start'>
          <h5 className='mb-2'>Try it out</h5>
          <div className='fs-small lh-sm'>{title}</div>
        </Flex>
        <div>
          <Button
            id='try-it-btn'
            disabled={isLoading}
            onClick={request}
            size='small'
          >
            {data ? 'Test again' : 'Run test'}{' '}
          </Button>
        </div>
      </Row>
      {data && (
        <div id={isLoading ? undefined : 'try-it-results'}>
          <FormGroup />
          <div style={{ opacity: isLoading ? 0.5 : 1 }} className='fade '>
            <Highlight forceExpanded className='json'>
              {data}
            </Highlight>
          </div>
        </div>
      )}
      {isLoading && !data && (
        <div className='text-center'>
          <Loader />
        </div>
      )}
    </div>
  ) : (
    <div />
  )
}

TryIt.displayName = 'TryIt'

export default ConfigProvider(TryIt)
