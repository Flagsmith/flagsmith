import { EdgeServerKey, User } from 'common/types/responses'
import getUserDisplayName from 'common/utils/getUserDisplayName'

export type EdgeServerKeyCreator = Pick<
  User,
  'email' | 'first_name' | 'id' | 'last_name'
>

const getCreatedByName = (
  edgeServerKey: EdgeServerKey,
  organisationUsers: EdgeServerKeyCreator[] | undefined,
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
