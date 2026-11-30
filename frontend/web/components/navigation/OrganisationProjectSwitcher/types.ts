import { Organisation } from 'common/types/responses'
import { SwitcherListProps } from './components/SwitcherList'

// What the container gives both panels; each panel adds what differs (the
// projects label, focus, the create actions)
export type SwitcherPanelProps = {
  organisation: Pick<Organisation, 'id' | 'name'> | undefined
  organisationList: Omit<SwitcherListProps, 'footer'>
  projectList: Omit<SwitcherListProps, 'footer' | 'label' | 'autoFocus'>
  onCreateOrganisation?: () => void
  onCreateProject?: () => void
}
