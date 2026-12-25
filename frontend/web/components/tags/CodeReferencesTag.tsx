import React, { FC, MouseEvent } from 'react'
import { ProjectFlag, VCSProvider } from 'common/types/responses'
import Format from 'common/utils/format'
import BareButton from 'components/base/forms/BareButton'
import Tooltip from 'components/Tooltip'
import VCSProviderTag from './VCSProviderTag'

type CodeReferencesTagProps = {
  counts: ProjectFlag['code_references_counts'] | undefined
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void
}

const CodeReferencesTag: FC<CodeReferencesTagProps> = ({ counts, onClick }) => {
  if (!counts?.length) {
    return null
  }

  const total = counts.reduce((sum, { count }) => sum + count, 0)
  const references = Format.pluralise(total, 'reference', 'references')
  const repositories = Format.pluralise(
    counts.length,
    'repository',
    'repositories',
  )
  const tag = (
    <VCSProviderTag
      count={total}
      isWarning={total === 0}
      vcsProvider={VCSProvider.GITHUB}
    />
  )

  const label = `${references} found in ${repositories}`

  return (
    <Tooltip
      title={
        onClick ? (
          <BareButton aria-label={label} onClick={onClick}>
            {tag}
          </BareButton>
        ) : (
          tag
        )
      }
      place='top'
    >
      {label}
    </Tooltip>
  )
}

export default CodeReferencesTag
