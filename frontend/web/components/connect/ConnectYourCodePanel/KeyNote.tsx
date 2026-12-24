import React, { FC } from 'react'
import { BodyText } from 'components/base/typography'

type KeyNoteProps = {
  serverKey: string | null | undefined
  missing: boolean
}

// Says which key the snippet carries, and how to get a server-side one.
const KeyNote: FC<KeyNoteProps> = ({ missing, serverKey }) => {
  if (missing) return null
  if (serverKey) {
    return (
      <BodyText size='sm' muted className='mt-2'>
        This uses a server-side key for this environment. Keep it on your
        server, never in client code.
      </BodyText>
    )
  }
  return (
    <BodyText size='sm' muted className='mt-2'>
      All your keys are in Environment settings → SDK keys. Server SDKs use a
      server-side key.
    </BodyText>
  )
}

export default KeyNote
