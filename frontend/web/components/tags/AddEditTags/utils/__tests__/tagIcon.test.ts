import { Tag, TagType } from 'common/types/responses'
import { tagIcon } from 'components/tags/AddEditTags/utils/tagIcon'

const tag = (type: TagType, label = 'x', is_permanent = false): Tag => ({
  color: '',
  description: '',
  id: 1,
  is_permanent,
  is_system_tag: type !== 'NONE',
  label,
  project: 1,
  type,
})

describe('tagIcon', () => {
  it.each([
    [tag('NONE'), undefined],
    [tag('NONE', 'x', true), 'lock'],
    [tag('STALE', 'Stale'), 'clock'],
    [tag('GITHUB', 'PR Open'), 'pr-linked'],
    [tag('GITHUB', 'PR Dequeued'), undefined],
    [tag('GITHUB', 'Issue Closed'), 'issue-closed'],
    [tag('GITLAB', 'MR Merged'), 'pr-merged'],
    [tag('GITLAB', 'Issue Open'), 'issue-linked'],
  ])('%o shows %s', (value, icon) => {
    expect(tagIcon(value)).toBe(icon)
  })
})
