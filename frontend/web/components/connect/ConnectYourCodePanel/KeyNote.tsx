import React, { FC } from 'react'
import { BodyText } from 'components/base/typography'
import type { SdkKeyType } from 'components/connect/sdkLangs'

const KEY_NOTES: Record<SdkKeyType, string> = {
  client: 'All your keys are in Environment settings → SDK keys.',
  server:
    'Replace <YOUR_SERVER_SIDE_KEY> with a server-side key from Environment settings → SDK keys. Keep it on your server, never in client code.',
}

const KeyNote: FC<{ keyType: SdkKeyType }> = ({ keyType }) => (
  <BodyText size='sm' muted className='mt-2'>
    {KEY_NOTES[keyType]}
  </BodyText>
)

export default KeyNote
