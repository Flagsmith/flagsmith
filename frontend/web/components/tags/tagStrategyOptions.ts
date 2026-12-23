import { TagStrategy } from 'common/types/responses'

export const TAG_STRATEGY_OPTIONS: { label: string; value: TagStrategy }[] = [
  { label: 'Has all', value: TagStrategy.INTERSECTION },
  { label: 'Has some', value: TagStrategy.UNION },
]
