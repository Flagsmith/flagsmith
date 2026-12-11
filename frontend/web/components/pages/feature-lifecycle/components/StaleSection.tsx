import React, { FC, useCallback } from 'react'
import DropdownMenu, { DropdownMenuItem } from 'components/base/DropdownMenu'
import Icon from 'components/icons/Icon'
import SectionShell from './SectionShell'
import { useClientPagination } from 'components/pages/feature-lifecycle/hooks/useClientPagination'
import { useLazyGetFeatureCodeReferencesQuery } from 'common/services/useCodeReferences'
import Utils from 'common/utils/utils'
import type { ProjectFlag } from 'common/types/responses'
import type { FilterState } from 'common/types/featureFilters'

type StaleSectionProps = {
  flags: ProjectFlag[]
  isLoading: boolean
  error: unknown
  projectId: number
  filters: FilterState
  hasFilters: boolean
  onFilterChange: (updates: Partial<FilterState>) => void
  onClearFilters: () => void
  onFeatureClick?: (flag: ProjectFlag) => void
}

const StaleSection: FC<StaleSectionProps> = ({
  error,
  filters,
  flags,
  hasFilters,
  isLoading,
  onClearFilters,
  onFeatureClick,
  onFilterChange,
  projectId,
}) => {
  const [triggerGetCodeReferences] = useLazyGetFeatureCodeReferencesQuery()

  const { goToPage, nextPage, pageItems, paging, prevPage } =
    useClientPagination({ items: flags })

  const handleCopyCleanupPrompt = useCallback(
    async (flag: ProjectFlag) => {
      try {
        const { data } = await triggerGetCodeReferences({
          featureId: flag.id,
          projectId,
        })

        const codeReferences =
          data
            ?.flatMap((repo) =>
              repo.code_references.map(
                (ref) => `- ${ref.file_path}:${ref.line_number}`,
              ),
            )
            .join('\n') || 'No code references found.'

        const prompt = [
          'We need to clean up feature flag usage in the code.',
          `Our goal is to delete references of the "${flag.name}" feature.`,
          'We need to delete the feature flag check so that the code path is no longer guarded by the feature flag.',
          '',
          'These are the occurrences of this feature flag in this repository:',
          codeReferences,
        ].join('\n')

        Utils.copyToClipboard(prompt, 'Cleanup prompt copied to clipboard')
      } catch {
        toast('Failed to fetch code references', 'danger')
      }
    },
    [triggerGetCodeReferences, projectId],
  )

  return (
    <SectionShell
      id='stale-list'
      projectId={projectId}
      items={pageItems}
      paging={paging}
      isLoading={isLoading}
      error={error}
      filters={filters}
      hasFilters={hasFilters}
      onFilterChange={onFilterChange}
      onClearFilters={onClearFilters}
      onFeatureClick={onFeatureClick}
      emptyLabel='No stale features with code references found.'
      nextPage={nextPage}
      prevPage={prevPage}
      goToPage={goToPage}
      renderActions={(flag) => (
        <DropdownMenu aria-label={`Actions for ${flag.name}`}>
          <DropdownMenuItem onSelect={() => handleCopyCleanupPrompt(flag)}>
            <Icon name='copy' />
            Copy Cleanup AI Prompt
          </DropdownMenuItem>
        </DropdownMenu>
      )}
    />
  )
}

export default StaleSection
