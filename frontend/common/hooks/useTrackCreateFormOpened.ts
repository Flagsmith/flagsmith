import { useEffect } from 'react'
import API from 'project/api'
import Constants from 'common/constants'
import { SetupResource } from 'common/types/setupEvents'

/** Tracks each time a form for creating `resource` opens; pass `isOpen` when it can also be hidden or editing. */
export const useTrackCreateFormOpened = (
  resource: SetupResource,
  isOpen = true,
) => {
  useEffect(() => {
    if (isOpen) {
      API.trackEvent(Constants.events.CREATE_FORM_OPENED(resource))
    }
  }, [isOpen, resource])
}
