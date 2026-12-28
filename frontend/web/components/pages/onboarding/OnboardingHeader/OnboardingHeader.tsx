import { FC } from 'react'
import Constants from 'common/constants'
import { sanitizeFeatureName } from 'common/utils/sanitizeFeatureName'
import { BodyText, HeadingText } from 'components/base/typography'
import InlineInput from 'components/pages/onboarding/InlineInput'
import './OnboardingHeader.scss'

export type OnboardingHeaderProps = {
  organisationName: string
  projectName: string
  featureName: string
  // Project enforces lower-case feature names - feeds the flag-name normaliser.
  caseSensitive: boolean
  onRenameOrganisation?: (name: string) => void
  onRenameProject?: (name: string) => void
  onRenameFeature?: (name: string) => void
  // Setup still running: the names don't exist yet.
  loading?: boolean
  // The flags haven't loaded, so a rename would have nothing to rename.
  flagLoading?: boolean
}

const OnboardingHeader: FC<OnboardingHeaderProps> = ({
  caseSensitive,
  featureName,
  flagLoading,
  loading,
  onRenameFeature,
  onRenameOrganisation,
  onRenameProject,
  organisationName,
  projectName,
}) => (
  <header className='d-flex flex-column mx-0'>
    <BodyText size='xs' muted>
      Onboarding / Connect your app
    </BodyText>
    <HeadingText level={1}>Welcome, let’s get you live 👋</HeadingText>
    <BodyText muted className='onboarding-header__subtitle'>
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
        loading={loading || flagLoading}
        label='Flag'
        value={featureName}
        variant='accent'
        maxLength={Constants.forms.maxLength.FEATURE_ID}
        transform={(raw) => sanitizeFeatureName(raw, caseSensitive)}
        onCommit={(name) => onRenameFeature?.(name)}
      />
    </BodyText>
  </header>
)

export default OnboardingHeader
