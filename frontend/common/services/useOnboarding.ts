import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

export const onboardingService = service
  .enhanceEndpoints({ addTagTypes: ['Onboarding', 'Profile'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      updateOnboarding: builder.mutation<
        Res['onboarding'],
        Req['updateOnboarding']
      >({
        // The profile carries the onboarding answers.
        invalidatesTags: [
          { id: 'LIST', type: 'Onboarding' },
          { id: 'LIST', type: 'Profile' },
        ],
        query: (query: Req['updateOnboarding']) => ({
          body: query,
          method: 'PATCH',
          url: `auth/users/me/onboarding/`,
        }),
      }),
      // END OF ENDPOINTS
    }),
  })

export async function updateOnboarding(
  store: any,
  data: Req['updateOnboarding'],
  options?: Parameters<
    typeof onboardingService.endpoints.updateOnboarding.initiate
  >[1],
) {
  return store.dispatch(
    onboardingService.endpoints.updateOnboarding.initiate(data, options),
  )
}
// END OF FUNCTION_EXPORTS

export const {
  useUpdateOnboardingMutation,
  // END OF EXPORTS
} = onboardingService

/* Usage examples:
const { data, isLoading } = useGetOnboardingQuery({ id: 2 }, {}) //get hook
const [createOnboarding, { isLoading, data, isSuccess }] = useCreateOnboardingMutation() //create hook
onboardingService.endpoints.getOnboarding.select({id: 2})(store.getState()) //access data from any function
*/
