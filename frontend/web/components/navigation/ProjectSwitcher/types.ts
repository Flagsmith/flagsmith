import { Organisation } from 'common/types/responses'
import { SwitcherListProps } from './SwitcherList'

type ListProps = Omit<SwitcherListProps, 'footer'>

export type SwitcherLayoutProps = {
  organisation: Pick<Organisation, 'id' | 'name'> | undefined
  organisationList: ListProps
  projectList: ListProps
  onCreateOrganisation?: () => void
  onCreateProject?: () => void
}
