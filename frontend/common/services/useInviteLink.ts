import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

const ROLES = ['ADMIN', 'USER']

export const inviteLinkService = service
  .enhanceEndpoints({ addTagTypes: ['InviteLink'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      // An organisation without links gets one per role on first read.
      getInviteLinks: builder.query<Res['inviteLinks'], Req['getInviteLinks']>({
        providesTags: [{ id: 'LIST', type: 'InviteLink' }],
        queryFn: async ({ organisationId }, _, _2, baseQuery) => {
          const url = `organisations/${organisationId}/invite-links/`
          const first = await baseQuery({ url })
          if (first.error) return { error: first.error }
          const links: Res['inviteLinks'] = Array.isArray(first.data)
            ? first.data
            : []
          if (links.length) return { data: links }
          const created = await Promise.all(
            ROLES.map((role) =>
              baseQuery({ body: { role }, method: 'POST', url }),
            ),
          )
          const failed = created.find((res) => res.error)
          if (failed?.error) return { error: failed.error }
          const second = await baseQuery({ url })
          if (second.error) return { error: second.error }
          return { data: Array.isArray(second.data) ? second.data : [] }
        },
      }),
      // Replaces a link with a fresh one for the same role.
      regenerateInviteLink: builder.mutation<void, Req['regenerateInviteLink']>(
        {
          invalidatesTags: [{ id: 'LIST', type: 'InviteLink' }],
          queryFn: async ({ link, organisationId }, _, _2, baseQuery) => {
            const url = `organisations/${organisationId}/invite-links/`
            const removed = await baseQuery({
              method: 'DELETE',
              url: `${url}${link.id}/`,
            })
            if (removed.error) return { error: removed.error }
            const created = await baseQuery({
              body: { role: link.role },
              method: 'POST',
              url,
            })
            if (created.error) return { error: created.error }
            return { data: undefined }
          },
        },
      ),
      // END OF ENDPOINTS
    }),
  })

export const {
  useGetInviteLinksQuery,
  useRegenerateInviteLinkMutation,
  // END OF EXPORTS
} = inviteLinkService
