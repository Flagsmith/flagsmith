import { Tag } from 'common/types/responses'
import {
  findTagByLabel,
  matchTags,
} from 'components/tags/AddEditTags/utils/tagSearch'

const tag = (id: number, label: string): Tag => ({
  color: '',
  description: '',
  id,
  is_permanent: false,
  is_system_tag: false,
  label,
  project: 1,
  type: 'NONE',
})

const tags = [tag(1, 'Onboarding'), tag(2, 'PR Closed'), tag(3, 'Billing')]

describe('matchTags', () => {
  it.each([
    ['', [1, 2, 3]],
    ['   ', [1, 2, 3]],
    ['board', [1]],
    ['  pr ', [2]],
    ['BILL', [3]],
    ['nothing', []],
  ])('"%s" matches %j', (search, ids) => {
    expect(matchTags(tags, search).map((t) => t.id)).toEqual(ids)
  })
})

describe('findTagByLabel', () => {
  it.each([
    ['onboarding', undefined, 1],
    [' Onboarding ', undefined, 1],
    ['Onboard', undefined, undefined],
    ['onboarding', 1, undefined],
  ])('"%s" except %s finds %s', (label, exceptId, id) => {
    expect(findTagByLabel(tags, label, exceptId)?.id).toBe(id)
  })
})
