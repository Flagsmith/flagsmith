import { Organisation } from 'common/types/responses'
import { SwitcherListProps } from './components/SwitcherList'

// What the panel gives both layouts; each layout adds what differs (the
// projects label, focus, the create actions)
export type SwitcherLayoutProps = {
  organisation: Pick<Organisation, 'id' | 'name'> | undefined
  organisationList: Omit<SwitcherListProps, 'footer'>
  projectList: Omit<SwitcherListProps, 'footer' | 'label' | 'autoFocus'>
  onCreateOrganisation?: () => void
  onCreateProject?: () => void
}
