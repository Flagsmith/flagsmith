import React, { FC } from 'react'
import { BodyText } from 'components/base/typography'
import type { SdkKeyType } from 'components/connect/sdkLangs'

const KEY_NOTES: Record<SdkKeyType, string> = {
  client: 'All your keys are in Environment settings → SDK keys.',
  server:
    'This uses a server-side key for this environment. Keep it on your server, never in client code.',
}

// Says which key the snippet carries.
const KeyNote: FC<{ keyType: SdkKeyType }> = ({ keyType }) => (
  <BodyText size='sm' muted className='mt-2'>
    {KEY_NOTES[keyType]}
  </BodyText>
)

export default KeyNote
