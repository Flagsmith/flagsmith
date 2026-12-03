import { Req } from 'common/types/requests'
import { service } from 'common/service'

// Posts to the frontend server's own event log, not the API.
export const eventService = service.injectEndpoints({
  endpoints: (builder) => ({
    createEvent: builder.mutation<void, Req['createEvent']>({
      query: (body) => ({
        body,
        method: 'POST',
        url: `${document.location.origin}/api/event`,
      }),
    }),
  }),
})

export const postEvent = (store: any, body: Req['createEvent']) =>
  store.dispatch(eventService.endpoints.createEvent.initiate(body)).unwrap()
