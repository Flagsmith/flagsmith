import { FC } from 'react'
import { useGetMyGroupsQuery } from 'common/services/useMyGroup'
import GroupSelect, { GroupSelectType } from './GroupSelect'

type MyGroupsSelectType = Omit<GroupSelectType, 'groups'> & {
  orgId: string | number | undefined
}

const MyGroupsSelect: FC<MyGroupsSelectType> = ({ orgId, ...props }) => {
  const { data } = useGetMyGroupsQuery(
    { orgId: Number(orgId), page_size: 1 },
    { skip: !orgId },
  )
  return <GroupSelect {...props} groups={data?.results} />
}

export default MyGroupsSelect
