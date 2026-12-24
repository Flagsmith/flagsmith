import React, { FC } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'

type CompareLoadErrorProps = {
  message: string
  onRetry: () => void
}

const CompareLoadError: FC<CompareLoadErrorProps> = ({ message, onRetry }) => (
  <Banner
    type='error'
    action={
      <Button theme='outline' size='small' onClick={onRetry}>
        Try again
      </Button>
    }
  >
    {message}
  </Banner>
)

export default CompareLoadError
