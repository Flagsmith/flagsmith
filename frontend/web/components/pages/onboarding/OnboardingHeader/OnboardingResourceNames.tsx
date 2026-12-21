import React, { FC } from 'react'
import Constants from 'common/constants'
import { BodyText } from 'components/base/typography'
import { sanitizeFeatureName } from 'common/utils/sanitizeFeatureName'
import InlineInput from 'components/pages/onboarding/InlineInput'

export type OnboardingResourceNamesProps = {
  organisationName: string
  projectName: string
  featureName: string
  // Project enforces lower-case feature names; feeds the flag-name normaliser.
  caseSensitive: boolean
  onRenameOrganisation?: (name: string) => void
  onRenameProject?: (name: string) => void
  onRenameFeature?: (name: string) => void
  // Setup still running: the names don't exist yet.
  loading?: boolean
}

const OnboardingResourceNames: FC<OnboardingResourceNamesProps> = ({
  caseSensitive,
  featureName,
  loading,
  onRenameFeature,
  onRenameOrganisation,
  onRenameProject,
  organisationName,
  projectName,
}) => (
  <BodyText muted className='onboarding-header__names'>
    {loading
      ? 'We’re setting up your organisation'
      : 'We created your organisation'}{' '}
    <InlineInput
      loading={loading}
      label='Organisation'
      value={organisationName}
      onCommit={(name) => onRenameOrganisation?.(name)}
    />
    , your project{' '}
    <InlineInput
      loading={loading}
      label='Project'
      value={projectName}
      onCommit={(name) => onRenameProject?.(name)}
    />{' '}
    and your flag{' '}
    <InlineInput
      loading={loading}
      label='Flag'
      value={featureName}
      variant='accent'
      maxLength={Constants.forms.maxLength.FEATURE_ID}
      transform={(raw) => sanitizeFeatureName(raw, caseSensitive)}
      onCommit={(name) => onRenameFeature?.(name)}
    />
  </BodyText>
)

export default OnboardingResourceNames
