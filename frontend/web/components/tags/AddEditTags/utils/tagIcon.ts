import { Tag } from 'common/types/responses'
import { IconName } from 'components/icons/Icon'

// Labels from GitHubTag and GitLabTagLabel in the API's integrations
const VCS_ICONS: Partial<Record<string, IconName>> = {
  'Issue Closed': 'issue-closed',
  'Issue Open': 'issue-linked',
  'MR Closed': 'pr-closed',
  'MR Draft': 'pr-draft',
  'MR Merged': 'pr-merged',
  'MR Open': 'pr-linked',
  'PR Closed': 'pr-closed',
  'PR Draft': 'pr-draft',
  'PR Merged': 'pr-merged',
  'PR Open': 'pr-linked',
}

// What a tag means beyond its name, as its chip shows it
export const tagIcon = (tag: Tag): IconName | undefined => {
  if (tag.type === 'STALE') return 'clock'
  if (tag.type === 'GITHUB' || tag.type === 'GITLAB') {
    return VCS_ICONS[tag.label]
  }
  return tag.is_permanent ? 'lock' : undefined
}
