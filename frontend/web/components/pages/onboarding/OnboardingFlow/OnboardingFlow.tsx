import React, { FC, useEffect, useMemo, useRef, useState } from 'react'
import { useHistory } from 'react-router-dom'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import OnboardingHeader from 'components/pages/onboarding/OnboardingHeader'
import OnboardingAbout, {
  getAboutTraits,
  OnboardingAboutAnswers,
} from 'components/pages/onboarding/OnboardingAbout'
import ThemeToggle from 'components/ThemeToggle'
import ConnectPanel, { ConnectTab } from 'components/connect/ConnectPanel'
import type { SdkLang } from 'components/connect/sdkLangs'
import OnboardingTerminal from 'components/pages/onboarding/OnboardingTerminal'
import OnboardingFlagsTable from 'components/pages/onboarding/OnboardingFlagsTable'
import OnboardingNextSteps, {
  OnboardingNextStep,
} from 'components/pages/onboarding/OnboardingNextSteps'
import { openRolloutQuest } from 'components/pages/onboarding/OnboardingRolloutQuest'
import { useEnsureOnboardingResources } from 'components/pages/onboarding/hooks/useEnsureOnboardingResources'
import { useOnboardingFlagRename } from 'components/pages/onboarding/hooks/useOnboardingFlagRename'
import { useOnboardingFlag } from 'components/pages/onboarding/hooks/useOnboardingFlag'
import { useOnboardingConnection } from 'components/pages/onboarding/hooks/useOnboardingConnection'
import { useAboutAnswered } from 'components/pages/onboarding/hooks/useAboutAnswered'
import { useUpdateOrganisationMutation } from 'common/services/useOrganisation'
import { useUpdateProjectMutation } from 'common/services/useProject'
import { useGetProfileQuery } from 'common/services/useProfile'
import API from 'project/api'
import Constants from 'common/constants'
import { isPendingAuthorisation } from 'common/utils/pendingAuthorisation'
import { skippedExtra } from 'components/pages/onboarding/hooks/onboardingEvents'
import './OnboardingFlow.scss'
import Loader from 'components/Loader'

type OnboardingSnippet = 'install' | 'wire'
type OnboardingEvent = { category: string; event: string }
type TrackExtra = Record<string, string | number | boolean | null>

// The onboarding flow, rendered at /getting-started for the new_flow arm of
// onboarding_new_flow (see GettingStartedGate).
const OnboardingFlow: FC = () => {
  const {
    caseSensitive,
    environment,
    environmentKey,
    featureName: bootstrappedFeatureName,
    organisationId,
    organisationName,
    projectId,
    projectName,
    status,
  } = useEnsureOnboardingResources()

  const history = useHistory()
  const [updateOrganisation] = useUpdateOrganisationMutation()
  const [updateProject] = useUpdateProjectMutation()
  // Already fetched by useEnsureOnboardingResources, so this is a cache read.
  const { data: profile } = useGetProfileQuery({})

  // A client waiting on the consent screen sent this user here to sign up. It
  // is answered once the workspace exists, never on load: bootstrapping is a
  // chain of creates, and navigating away mid-chain leaves it half done. The
  // client returns the browser here afterwards, by then with nothing pending.
  const [leavingForConsent, setLeavingForConsent] = useState(false)
  useEffect(() => {
    if (status !== 'ready') {
      return
    }
    const pending = API.getRedirect()
    if (isPendingAuthorisation(pending)) {
      API.setRedirect('')
      setLeavingForConsent(true)
      history.replace(pending)
    }
  }, [status, history])

  // Inline renames are optimistic, reverting on failure. featureName drives the
  // snippets, so it defaults to the bootstrapped flag.
  const [renamedOrganisation, setRenamedOrganisation] = useState<string | null>(
    null,
  )
  const [renamedProject, setRenamedProject] = useState<string | null>(null)
  const [renamedFeature, setRenamedFeature] = useState<string | null>(null)
  const organisationDisplayName = renamedOrganisation ?? organisationName
  const projectDisplayName = renamedProject ?? projectName
  const featureName = renamedFeature ?? bootstrappedFeatureName
  const { isReady: flagReady, rename: renameFlag } = useOnboardingFlagRename({
    environment,
    featureName,
    projectId,
  })

  // Real first-evaluation signal: polls the environment's onboarding
  // status until Edge reports its first SDK evaluation.
  const connection = useOnboardingConnection(environmentKey)
  // Session-only: a reload resets the checklist. Fine for onboarding.
  const [installCopied, setInstallCopied] = useState(false)
  const [snippetCopied, setSnippetCopied] = useState(false)
  const [promptCopied, setPromptCopied] = useState(false)
  const [aboutAnswered, markAboutAnswered] = useAboutAnswered()
  const {
    enabled: flagEnabled,
    flagId,
    isToggling,
    ready: flagStateReady,
    tags: flagTags,
    toggle: toggleFlag,
  } = useOnboardingFlag(environment, projectId, featureName)

  // Single-field PATCHes; the shell adopts the new names on its next load.
  const renameOrganisation = async (name: string) => {
    if (organisationId === null) {
      return
    }
    const previous = organisationDisplayName
    setRenamedOrganisation(name)
    try {
      await updateOrganisation({ body: { name }, id: organisationId }).unwrap()
      toast('Organisation name updated')
    } catch {
      setRenamedOrganisation(previous)
      toast(
        'Couldn’t update your organisation name. Please try again.',
        'danger',
      )
    }
  }
  const renameProject = async (name: string) => {
    if (projectId === null) {
      return
    }
    const previous = projectDisplayName
    setRenamedProject(name)
    try {
      await updateProject({ body: { name }, id: projectId }).unwrap()
      toast('Project name updated')
    } catch {
      setRenamedProject(previous)
      toast('Couldn’t update your project name. Please try again.', 'danger')
    }
  }
  // Flag name and snippet stay in lockstep; persists via delete + recreate.
  const renameFeature = async (name: string) => {
    const previous = featureName
    setRenamedFeature(name)
    if (await renameFlag(name)) {
      toast('Flag name updated')
    } else {
      setRenamedFeature(previous)
      // Don't alarm on a rename fired before the flag query settles.
      if (flagReady) {
        toast('Couldn’t rename your flag. Please try again.', 'danger')
      }
    }
  }

  // Where a quest ends up: the flag's real config, nothing faked.
  const goToFlagConfig = (step: OnboardingNextStep) => {
    if (projectId === null) {
      return
    }
    const base = `/project/${projectId}/environment/${environmentKey}`
    if (step === 'experiment') {
      history.push(`${base}/experiments`)
      return
    }
    if (flagId === null) {
      return
    }
    // Tab param is the slugified tab label (see TabMenu/Tabs urlParam).
    const tab = step === 'rollout' ? 'segment-overrides' : 'value'
    history.push(`${base}/features?feature=${flagId}&tab=${tab}`)
  }

  const environmentId = environment?.id
  // Memoised so the connection effect below doesn't re-run every render.
  const diagnosticIds = useMemo(
    () => ({
      environment_id: environmentId,
      organisation_id: organisationId,
      project_id: projectId,
    }),
    [environmentId, organisationId, projectId],
  )

  // Off, rollout deep-links to the overrides tab like every other next step.
  // Read on click rather than on render: hasFeature counts an evaluation, and
  // this page re-renders on every connection poll.
  const track = (event: OnboardingEvent, extra: TrackExtra = {}) =>
    API.trackEvent({ ...event, extra: { ...diagnosticIds, ...extra } })
  const goToNextStep = (step: OnboardingNextStep) => {
    track(Constants.events.ONBOARDING_NEXT_STEP_SELECTED, { step })
    return step === 'rollout' &&
      Utils.getFlagsmithHasFeature('onboarding_rollout_quest')
      ? openRolloutQuest({
          diagnosticIds,
          featureName,
          onContinue: () => goToFlagConfig('rollout'),
          who: { email: profile?.email, organisation: organisationDisplayName },
        })
      : goToFlagConfig(step)
  }
  // Skip timing counts from when the page is usable, not from mount.
  const readyAt = useRef<number | null>(null)
  useEffect(() => {
    if (status === 'ready' && readyAt.current === null) {
      readyAt.current = performance.now()
    }
  }, [status])
  // Chromeless flow, so it owns its only exit.
  const skipToApp = () => {
    track(
      Constants.events.ONBOARDING_SKIPPED,
      skippedExtra(
        {
          connected: connection.status === 'connected',
          installCopied,
          promptCopied,
          snippetCopied,
        },
        readyAt.current,
        performance.now(),
      ),
    )
    history.push(
      organisationId !== null
        ? `/organisation/${organisationId}/projects`
        : '/',
    )
  }
  const answerAbout = (answers: OnboardingAboutAnswers) => {
    API.trackTraits(getAboutTraits(answers))
    track(Constants.events.ONBOARDING_ABOUT_ANSWERED, answers)
    markAboutAnswered()
  }
  const trackSnippetCopied = (snippet: OnboardingSnippet, sdk: string) =>
    track(Constants.events.ONBOARDING_SNIPPET_COPIED, { sdk, snippet })
  const handleCopyInstall = (sdk: string) => {
    trackSnippetCopied('install', sdk)
    setInstallCopied(true)
  }
  const handleCopyWire = (sdk: string) => {
    trackSnippetCopied('wire', sdk)
    setSnippetCopied(true)
  }
  const handleCopyPrompt = () => {
    track(Constants.events.ONBOARDING_AI_CONNECT)
    setPromptCopied(true)
  }
  const handleSelectSdk = (lang: SdkLang) =>
    track(Constants.events.ONBOARDING_SDK_SELECTED, { sdk: lang.label })
  const handleSelectTab = (tab: ConnectTab) =>
    track(Constants.events.ONBOARDING_CONNECT_TAB_SELECTED, { tab })
  const trackedConnection = useRef(false)
  useEffect(() => {
    if (connection.status !== 'connected' || trackedConnection.current) return
    trackedConnection.current = true
    API.trackEvent({
      ...Constants.events.ONBOARDING_SDK_CONNECTED,
      extra: {
        ...diagnosticIds,
        connected_on_page: connection.connectedOnPage,
        sdk: connection.sdkLabel,
      },
    })
  }, [connection, diagnosticIds])

  const handleToggleFlag = async (enabled: boolean) => {
    const result = await toggleFlag(enabled)
    if (result === 'skipped') return
    track(
      result === 'toggled'
        ? Constants.events.ONBOARDING_FLAG_TOGGLED
        : Constants.events.ONBOARDING_FLAG_TOGGLE_FAILED,
      { enabled },
    )
  }

  // The page shows while setup runs; only the key and flag wait for it.
  const loading = status === 'creating'

  if (leavingForConsent) {
    return (
      <div className='onboarding-flow mx-auto text-center'>
        <Loader />
      </div>
    )
  }

  // Bootstrap failed (e.g. a plan org cap). Recoverable; a reload re-runs it.
  if (status === 'error') {
    return (
      <div className='onboarding-flow mx-auto text-center'>
        <h2 className='mb-2'>We couldn’t set up your workspace</h2>
        <p className='text-muted mb-3'>
          Something went wrong creating your starter project. Please try again.
        </p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    )
  }

  if (!aboutAnswered) {
    return (
      <div className='onboarding-flow mx-auto d-flex flex-column gap-4'>
        <div className='d-flex justify-content-end'>
          <ThemeToggle />
        </div>
        <OnboardingAbout
          firstName={profile?.first_name}
          onContinue={answerAbout}
        />
      </div>
    )
  }

  return (
    <div className='onboarding-flow mx-auto d-flex flex-column gap-4'>
      <div className='d-flex justify-content-end'>
        <ThemeToggle />
      </div>
      <OnboardingHeader
        loading={loading}
        organisationName={organisationDisplayName}
        projectName={projectDisplayName}
        featureName={featureName}
        caseSensitive={caseSensitive}
        onRenameOrganisation={renameOrganisation}
        onRenameProject={renameProject}
        onRenameFeature={renameFeature}
      />
      <ConnectPanel
        loading={loading}
        environmentKey={environmentKey}
        featureName={featureName}
        onCopyInstall={handleCopyInstall}
        onCopyWire={handleCopyWire}
        onCopyPrompt={handleCopyPrompt}
        onSelectSdk={handleSelectSdk}
        onSelectTab={handleSelectTab}
      />
      <OnboardingTerminal
        featureName={featureName}
        installCopied={installCopied}
        snippetCopied={snippetCopied}
        connected={connection.status === 'connected'}
        sdkLabel={connection.sdkLabel}
      />
      <OnboardingFlagsTable
        loading={loading}
        status={connection.status === 'connected' ? 'connected' : 'waiting'}
        flags={[
          {
            description: 'Controls the demo button shown to your users',
            enabled: flagEnabled,
            name: featureName,
            tags: flagTags,
          },
        ]}
        onToggle={(_flag, next) => handleToggleFlag(next)}
        togglingFlag={isToggling ? featureName : null}
        togglesReady={flagStateReady}
      />
      <OnboardingNextSteps
        locked={connection.status !== 'connected'}
        onSelect={goToNextStep}
      />
      <div className='d-flex justify-content-end'>
        <Button theme='text' disabled={loading} onClick={skipToApp}>
          <span className='d-inline-flex align-items-center gap-1'>
            Skip onboarding, I’m a pro
            <Icon name='arrow-right' width={14} />
          </span>
        </Button>
      </div>
    </div>
  )
}

export default OnboardingFlow
