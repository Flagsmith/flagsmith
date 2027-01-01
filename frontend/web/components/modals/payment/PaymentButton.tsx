import React, { FC, ReactNode } from 'react'
import Button, { ButtonSize } from 'components/base/forms/Button'
import { useChargebeeCheckout } from './hooks'

type PaymentButtonProps = {
  'data-cb-plan-id'?: string
  className?: string
  size?: ButtonSize
  children?: ReactNode
  isDisableAccount?: string
  hasActiveSubscription: boolean
  organisationId: number
}

export const PaymentButton: FC<PaymentButtonProps> = ({
  children,
  className,
  hasActiveSubscription,
  isDisableAccount,
  organisationId,
  size,
  ...rest
}) => {
  const planId = rest['data-cb-plan-id']
  const { isLoading, openCheckout } = useChargebeeCheckout({
    onSuccess: isDisableAccount
      ? () => {
          window.location.href = '/organisations'
        }
      : undefined,
    organisationId,
  })

  if (hasActiveSubscription) {
    return (
      <Button
        onClick={() => planId && openCheckout(planId)}
        className={className}
        size={size}
        disabled={isLoading}
      >
        {isLoading ? 'Processing...' : children}
      </Button>
    )
  }

  return (
    <Button
      data-cb-type='checkout'
      data-cb-plan-id={planId}
      className={className}
      size={size}
    >
      {children}
    </Button>
  )
}
