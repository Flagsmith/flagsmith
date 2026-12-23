import React, { FC, useEffect, useMemo, useRef, useState } from 'react'
import { useHistory } from 'react-router-dom'
import Button from 'components/base/forms/Button'
import { BodyText, HeadingText } from 'components/base/typography'
import OnboardingHeader, {
  OnboardingResourceNames,
} from 'components/pages/onboarding/OnboardingHeader'
import OnboardingAbout, {
  OnboardingAboutAnswers,
} from 'components/pages/onboarding/OnboardingAbout'
import OnboardingRail from 'components/pages/onboarding/OnboardingRail'
import OnboardingStatusStrip from 'components/pages/onboarding/OnboardingStatusStrip'
import ConnectPanel, { ConnectTab } from 'components/connect/ConnectPanel'
import { markOnboardingLeft } from 'common/utils/onboardingEntry'
import { useServerSideKey } from 'components/connect/hooks/useServerSideKey'
import { useCelebrateOnce } from 'components/connect/hooks/useCelebrateOnce'
import Confetti from 'components/connect/Confetti'
import { useFirstEvaluation } from 'components/connect/hooks/useFirstEvaluation'
import { NextStep, getNextStepPath } from 'components/connect/nextSteps'
import OnboardingNextSteps from 'components/pages/onboarding/OnboardingNextSteps'
import { openRolloutQuest } from 'components/pages/onboarding/OnboardingRolloutQuest'
import { useEnsureOnboardingResources } from 'components/pages/onboarding/hooks/useEnsureOnboardingResources'
import { useOnboardingFlagRename } from 'components/pages/onboarding/hooks/useOnboardingFlagRename'
import { useOnboardingFlag } from 'components/pages/onboarding/hooks/useOnboardingFlag'
import { useAboutAnswered } from 'components/pages/onboarding/hooks/useAboutAnswered'
import { getOnboardingStep } from 'components/pages/onboarding/hooks/onboardingStep'
import { useUpdateOrganisationMutation } from 'common/services/useOrganisation'
import { useUpdateProjectMutation } from 'common/services/useProject'
import { useGetProfileQuery } from 'common/services/useProfile'
import API from 'project/api'
import Constants from 'common/constants'
import { isPendingAuthorisation } from 'common/utils/pendingAuthorisation'
import { skippedExtra } from 'components/pages/onboarding/hooks/onboardingEvents'
import './OnboardingFlow.scss'

type OnboardingSnippet = 'install' | 'wire'
type OnboardingEvent = { category: string; event: string }
type TrackExtra = Record<string, string | number | boolean | null>

// The single-page onboarding flow, rendered at /getting-started for users in
// the single_page arm (see GettingStartedGate). Steps: about you, install,
// flip it. Setup runs in the background from the first step.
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
  const connection = useFirstEvaluation({ environmentKey })
  const serverSideKey = useServerSideKey(environmentKey, { create: true })
  // Session-only: a reload resets the checklist. Fine for onboarding.
  const [installCopied, setInstallCopied] = useState(false)
  const [snippetCopied, setSnippetCopied] = useState(false)
  const [promptCopied, setPromptCopied] = useState(false)
  const {
    enabled: flagEnabled,
    flagId,
    isToggling,
    ready: flagStateReady,
    toggle: toggleFlag,
  } = useOnboardingFlag(environment, projectId, featureName)
  const [aboutAnswered, markAboutAnswered] = useAboutAnswered()
  const connected = connection.status === 'connected'
  const step = getOnboardingStep({ aboutAnswered, connected })
  // First time setup sees it connected, even if it landed while they were away.
  // Not over the role questions, before they have tried to connect.
  const party = useCelebrateOnce(environmentKey, connected && step !== 'about')
  // Once connected the code is tucked away behind "View code".
  const [showCode, setShowCode] = useState(false)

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
  const goToFlagConfig = (step: NextStep) => {
    if (projectId === null) {
      return
    }
    const path = getNextStepPath({
      environmentKey,
      featureId: flagId,
      projectId,
      step,
    })
    if (path) {
      history.push(path)
    }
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
  const goToNextStep = (step: NextStep) => {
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
  // Land on the features page, where the connect banner picks up from here.
  const goToApp = () => {
    markOnboardingLeft()
    if (projectId !== null && environmentKey) {
      history.push(
        `/project/${projectId}/environment/${environmentKey}/features`,
      )
      return
    }
    history.push(
      organisationId !== null
        ? `/organisation/${organisationId}/projects`
        : '/',
    )
  }
  // Chromeless flow, so it owns its only exits: skip and finish.
  const skipToApp = () => {
    track(
      Constants.events.ONBOARDING_SKIPPED,
      skippedExtra(
        {
          connected,
          installCopied,
          promptCopied,
          snippetCopied,
        },
        readyAt.current,
        performance.now(),
      ),
    )
    goToApp()
  }
  const finishOnboarding = () => {
    track(Constants.events.ONBOARDING_FINISHED)
    goToApp()
  }
  const answerAbout = ({ goal, role }: OnboardingAboutAnswers) => {
    API.trackTraits({ onboarding_goal: goal, onboarding_role: role })
    track(Constants.events.ONBOARDING_ABOUT_ANSWERED, { goal, role })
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
  const handleSelectSdk = (sdk: string) =>
    track(Constants.events.ONBOARDING_SDK_SELECTED, { sdk })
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
        connected_on_page: connection.connectedThisVisit,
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
      <div className='onboarding-flow__message mx-auto text-center'>
        <Loader />
      </div>
    )
  }

  // Bootstrap failed (e.g. a plan org cap). Recoverable; a reload re-runs it.
  if (status === 'error') {
    return (
      <div className='onboarding-flow__message mx-auto text-center'>
        <HeadingText level={1} className='mb-2'>
          We couldn’t set up your workspace
        </HeadingText>
        <BodyText muted className='mb-3'>
          Something went wrong creating your starter project. Please try again.
        </BodyText>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    )
  }

  const connectPanel = (
    <ConnectPanel
      loading={loading}
      environmentKey={environmentKey}
      featureName={featureName}
      onCopyInstall={handleCopyInstall}
      onCopyWire={handleCopyWire}
      onCopyPrompt={handleCopyPrompt}
      onSelectSdk={handleSelectSdk}
      onSelectTab={handleSelectTab}
      serverSideKey={serverSideKey}
    />
  )

  return (
    <div className='onboarding-flow'>
      {party.celebrating && <Confetti onDone={party.stop} />}
      <OnboardingRail step={step} onFinish={finishOnboarding} />
      <main className='onboarding-flow__content d-flex flex-column gap-4'>
        {step === 'about' ? (
          <OnboardingAbout
            firstName={profile?.first_name}
            onContinue={answerAbout}
          />
        ) : (
          <>
            {step === 'install' ? (
              <>
                <OnboardingHeader
                  crumb='Onboarding / Install'
                  title='Install Flagsmith in your app'
                  subtitle='Add the SDK to your app and run it once. Your key and flag are already in the snippets.'
                >
                  <OnboardingResourceNames
                    loading={loading}
                    organisationName={organisationDisplayName}
                    projectName={projectDisplayName}
                    featureName={featureName}
                    caseSensitive={caseSensitive}
                    onRenameOrganisation={renameOrganisation}
                    onRenameProject={renameProject}
                    onRenameFeature={renameFeature}
                  />
                </OnboardingHeader>
                {connectPanel}
              </>
            ) : (
              <>
                <OnboardingHeader
                  crumb='Onboarding / Flip it'
                  title='Now flip it and watch your app change'
                  subtitle={
                    connection.sdkLabel
                      ? `Your app is connected with the ${connection.sdkLabel} SDK.`
                      : 'Your app is connected.'
                  }
                />
                <div>
                  <Button
                    theme='text'
                    aria-expanded={showCode}
                    aria-controls='onboarding-code'
                    onClick={() => setShowCode(!showCode)}
                  >
                    {showCode ? 'Hide code' : 'View code'}
                  </Button>
                </div>
                <div id='onboarding-code' hidden={!showCode}>
                  {connectPanel}
                </div>
              </>
            )}
            <OnboardingStatusStrip
              connected={connected}
              justConnected={connection.connectedThisVisit}
              featureName={featureName}
              enabled={flagEnabled}
              toggleBusy={!flagStateReady || isToggling}
              onToggle={handleToggleFlag}
              onLater={loading ? undefined : skipToApp}
            />
            {connected && (
              <OnboardingNextSteps locked={false} onSelect={goToNextStep} />
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default OnboardingFlow
