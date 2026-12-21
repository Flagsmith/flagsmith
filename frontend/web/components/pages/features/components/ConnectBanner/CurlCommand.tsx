import React, { FC } from 'react'
import Chip from 'components/base/Chip'
import { BodyText } from 'components/base/typography'
import Constants from 'common/constants'
import CodeCard from 'components/connect/CodeCard'
import { getCurlCommand } from './connectBannerState'

type CurlCommandProps = {
  environmentKey: string
}

// One terminal call counts as a first evaluation, no app needed.
const CurlCommand: FC<CurlCommandProps> = ({ environmentKey }) => (
  <div className='d-flex flex-column gap-2'>
    <CodeCard
      code={getCurlCommand(environmentKey, Constants.getFlagsmithSDKUrl())}
      language='bash'
      copyLabel='Copy command'
      headerLeft={<Chip size='sm'>Terminal</Chip>}
    />
    <BodyText muted>
      Waiting for the call. Then flip the flag below and run it again.
    </BodyText>
  </div>
)

export default CurlCommand
