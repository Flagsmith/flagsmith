import { EdgeServerKey, User } from 'common/types/responses'
import getUserDisplayName from 'common/utils/getUserDisplayName'

const getCreatedByName = (
  edgeServerKey: EdgeServerKey,
  organisationUsers: User[] | undefined,
): string | undefined => {
  if (edgeServerKey.created_by_master_api_key) {
    return 'API key'
  }
  const creator = organisationUsers?.find(
    (user) => user.id === edgeServerKey.created_by_user,
  )
  return creator && getUserDisplayName(creator)
}

export default getCreatedByName
