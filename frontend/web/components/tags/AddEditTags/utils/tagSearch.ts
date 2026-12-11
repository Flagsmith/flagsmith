import { Tag } from 'common/types/responses'

const normalise = (label: string) => label.trim().toLowerCase()

export const matchTags = (tags: Tag[], search: string): Tag[] => {
  const term = normalise(search)
  return term ? tags.filter((tag) => normalise(tag.label).includes(term)) : tags
}

// Names are unique per project, ignoring case and outer spaces
export const findTagByLabel = (
  tags: Tag[],
  label: string,
  exceptId?: number,
): Tag | undefined =>
  tags.find(
    (tag) => tag.id !== exceptId && normalise(tag.label) === normalise(label),
  )
