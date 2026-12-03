import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

export const userService = service
  .enhanceEndpoints({ addTagTypes: ['User'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getUsers: builder.query<Res['users'], Req['getUsers']>({
        providesTags: [{ id: 'LIST', type: 'User' }],
        query: (query) => ({
          url: `organisations/${query.organisationId}/users/`,
        }),
      }),
      removeOrganisationUser: builder.mutation<
        void,
        Req['removeOrganisationUser']
      >({
        invalidatesTags: [{ id: 'LIST', type: 'User' }],
        query: ({ organisationId, userId }) => ({
          body: [{ id: userId }],
          method: 'POST',
          url: `organisations/${organisationId}/remove-users/`,
        }),
      }),
      updateOrganisationUserRole: builder.mutation<
        void,
        Req['updateOrganisationUserRole']
      >({
        invalidatesTags: [{ id: 'LIST', type: 'User' }],
        query: ({ organisationId, role, userId }) => ({
          body: { role },
          method: 'POST',
          url: `organisations/${organisationId}/users/${userId}/update-role/`,
        }),
      }),
      // END OF ENDPOINTS
    }),
  })

export async function getUsers(
  store: any,
  data: Req['getUsers'],
  options?: Parameters<typeof userService.endpoints.getUsers.initiate>[1],
) {
  return store.dispatch(userService.endpoints.getUsers.initiate(data, options))
}
// END OF FUNCTION_EXPORTS

export const {
  useGetUsersQuery,
  useRemoveOrganisationUserMutation,
  useUpdateOrganisationUserRoleMutation,
  // END OF EXPORTS
} = userService

/* Usage examples:
const { data, isLoading } = useGetUsersQuery({ id: 2 }, {}) //get hook
const [createUsers, { isLoading, data, isSuccess }] = useCreateUsersMutation() //create hook
userService.endpoints.getUsers.select({id: 2})(store.getState()) //access data from any function
*/
