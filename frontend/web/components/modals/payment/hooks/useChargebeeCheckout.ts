import { useSession } from 'common/account/useSession'
import { useState } from 'react'
import { useCreateHostedPageMutation } from 'common/services/useAuth'

type UseChargebeeCheckoutParams = {
  organisationId: number | undefined
  onSuccess?: () => void
}

export const useChargebeeCheckout = ({
  onSuccess,
  organisationId,
}: UseChargebeeCheckoutParams) => {
  const { updateSubscription } = useSession()
  const [isLoading, setIsLoading] = useState(false)
  const [createHostedPage] = useCreateHostedPageMutation()

  const openCheckout = (planId: string) => {
    if (!organisationId) return

    setIsLoading(true)
    Chargebee.getInstance().openCheckout({
      close: () => {
        setIsLoading(false)
      },
      hostedPage() {
        return createHostedPage({ organisationId, plan_id: planId }).unwrap()
      },
      success: (res: any) => {
        updateSubscription(res)
        onSuccess?.()
      },
    })
  }

  return { isLoading, openCheckout }
}
