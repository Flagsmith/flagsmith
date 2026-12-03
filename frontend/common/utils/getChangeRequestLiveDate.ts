import moment from 'moment/moment'
import { ChangeRequest } from 'common/types/responses'

export const getChangeRequestLiveDate = (
  changeRequest: ChangeRequest | null | undefined,
) => {
  if (!changeRequest) return null
  if (changeRequest.environment_feature_versions.length > 0) {
    return moment(changeRequest.environment_feature_versions[0]?.live_from)
  }
  const changeSetLiveFrom = changeRequest.change_sets?.[0]?.live_from
  if (changeSetLiveFrom) return moment(changeSetLiveFrom)
  return moment(changeRequest.feature_states?.[0]?.live_from)
}
