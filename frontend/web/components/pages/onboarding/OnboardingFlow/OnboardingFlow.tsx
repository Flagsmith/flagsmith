import { FC, useCallback, useEffect, useState } from 'react'
import { useHistory } from 'react-router-dom'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import { ArrowRightIcon } from 'components/icons'
import { BodyText, HeadingText } from 'components/base/typography'
import OnboardingHeader from 'components/pages/onboarding/OnboardingHeader'
import OnboardingAbout, {
  OnboardingAboutAnswers,
} from 'components/pages/onboarding/OnboardingAbout'
import ConnectPanel from 'components/connect/ConnectPanel'
import Confetti from 'components/Confetti'
import OnboardingRail from 'components/pages/onboarding/OnboardingRail'
import OnboardingStatusStrip from 'components/pages/onboarding/OnboardingStatusStrip'
import { getOnboardingStep } from 'components/pages/onboarding/onboardingStep'
import OnboardingNextSteps, {
  OnboardingNextStep,
} from 'components/pages/onboarding/OnboardingNextSteps'
import { openRolloutQuest } from 'components/pages/onboarding/OnboardingRolloutQuest'
import { useEnsureOnboardingResources } from 'components/pages/onboarding/hooks/useEnsureOnboardingResources'
import { useOnboardingFlagRename } from 'components/pages/onboarding/hooks/useOnboardingFlagRename'
import { useOnboardingFlag } from 'components/pages/onboarding/hooks/useOnboardingFlag'
import { useOnboardingConnection } from 'components/pages/onboarding/hooks/useOnboardingConnection'
import { useOnboardingTracking } from 'components/pages/onboarding/hooks/useOnboardingTracking'
import { useCelebrateOnce } from 'components/connect/hooks/useCelebrateOnce'
import { dismissBanner } from 'components/connect/connectBannerStorage'
import { useUpdateOrganisationMutation } from 'common/services/useOrganisation'
import { useUpdateProjectMutation } from 'common/services/useProject'
import { useGetProfileQuery } from 'common/services/useProfile'
import API from 'project/api'
import { isPendingAuthorisation } from 'common/utils/pendingAuthorisation'
import './OnboardingFlow.scss'
import Loader from 'components/Loader'

// The onboarding flow, rendered at /getting-started for the new_flow arm of
// onboarding_new_flow (see GettingStartedGate).
type OnboardingFlowProps = {
  // Ask the role and goal questions even for an existing organisation.
  askQuestions?: boolean
}

const OnboardingFlow: FC<OnboardingFlowProps> = ({ askQuestions = false }) => {
  const {
    caseSensitive,
    environment,
    environmentKey,
    featureName: bootstrappedFeatureName,
    isNewOrganisation,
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
  const {
    isLoading: flagListLoading,
    isReady: flagReady,
    rename: renameFlag,
  } = useOnboardingFlagRename({
    environment,
    featureName,
    projectId,
  })

  // Real first-evaluation signal: polls the environment's onboarding
  // status until Edge reports its first SDK evaluation.
  const connection = useOnboardingConnection(
    environmentKey,
    isNewOrganisation === true,
  )
  // Only a new organisation, or the preview, is asked. A reload or a return
  // visit already has one, so the questions don't come back.
  const [questionsDone, setQuestionsDone] = useState(false)
  const askingQuestions =
    !questionsDone && (isNewOrganisation === true || askQuestions)
  const connected = connection.status === 'connected'
  const step = getOnboardingStep({
    aboutAnswered: !askingQuestions,
    connection: connection.status,
  })
  const [showCode, setShowCode] = useState(false)
  // Even if it landed while they were away, but not over the role questions.
  const party = useCelebrateOnce(environment?.id ?? null, step === 'flip')
  // Setup already said "You're live", so the features page doesn't repeat it.
  useEffect(() => {
    if (step === 'flip' && environment) dismissBanner(environment.id)
  }, [step, environment])
  const [roleCheer, setRoleCheer] = useState(false)
  const stopRoleCheer = useCallback(() => setRoleCheer(false), [])
  const {
    enabled: flagEnabled,
    flagId,
    isError: flagFailed,
    isToggling,
    ready: flagStateReady,
    retry: retryFlag,
    toggle: toggleFlag,
  } = useOnboardingFlag(environment, projectId, featureName)
  const tracking = useOnboardingTracking({
    connection,
    environmentId: environment?.id,
    organisationId,
    projectId,
    ready: status === 'ready',
    step,
  })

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

  // Off, rollout deep-links to the overrides tab like every other next step.
  // Read on click rather than on render: hasFeature counts an evaluation, and
  // this page re-renders on every connection poll.
  const goToNextStep = (step: OnboardingNextStep) => {
    tracking.trackNextStep(step)
    return step === 'rollout' &&
      Utils.getFlagsmithHasFeature('onboarding_rollout_quest')
      ? openRolloutQuest({
          diagnosticIds: tracking.diagnosticIds,
          featureName,
          onContinue: () => goToFlagConfig('rollout'),
          who: { email: profile?.email, organisation: organisationDisplayName },
        })
      : goToFlagConfig(step)
  }
  const goToApp = () => {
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
  // Chromeless flow, so it owns its only exits: later and finish.
  const skipToApp = () => {
    tracking.trackSkipped()
    goToApp()
  }
  const finishOnboarding = () => {
    tracking.trackFinished()
    goToApp()
  }
  const answerAbout = (answers: OnboardingAboutAnswers) => {
    tracking.trackAboutAnswered(answers)
    setQuestionsDone(true)
    setRoleCheer(true)
  }
  const handleToggleFlag = async (enabled: boolean) =>
    tracking.trackToggle(await toggleFlag(enabled), enabled)

  // The page shows while setup runs; only the key and flag wait for it.
  const loading = status === 'creating'

  if (leavingForConsent) {
    return (
      <div className='onboarding-flow__message mx-auto text-center py-5 px-4'>
        <Loader />
      </div>
    )
  }

  // Bootstrap failed (e.g. a plan org cap). Recoverable; a reload re-runs it.
  if (status === 'error') {
    return (
      <div className='onboarding-flow__message mx-auto text-center py-5 px-4'>
        <h2 className='mb-2'>We couldn’t set up your workspace</h2>
        <p className='text-muted mb-3'>
          Something went wrong creating your starter project. Please try again.
        </p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    )
  }

  // A failed check shows over every step, the questions included, so Retry is
  // always on offer.
  if (connection.status === 'error') {
    return (
      <div className='onboarding-flow__message mx-auto py-5 px-4'>
        <Banner
          type='error'
          title='We couldn’t check your app’s connection'
          action={
            <Button size='small' theme='text' onClick={connection.retry}>
              Retry
            </Button>
          }
        >
          Retry, or come back to setup later.
        </Banner>
      </div>
    )
  }

  // Checking whether the app already connected, so the wrong step never flashes.
  if (step === null) {
    return (
      <div className='onboarding-flow__message mx-auto text-center py-5 px-4'>
        <Loader />
      </div>
    )
  }

  return (
    <div className='onboarding-flow d-flex flex-column mx-0 flex-xl-row min-vh-100'>
      {party.celebrating && <Confetti onDone={party.stop} />}
      {/* Already connected: the big burst says it, so no second one after. */}
      {roleCheer && step !== 'flip' && (
        <Confetti size='small' onDone={stopRoleCheer} />
      )}
      <OnboardingRail step={step} onFinish={finishOnboarding} />
      <main className='onboarding-flow__content flex-fill d-flex flex-column mx-0 gap-4 px-3 pt-4 pb-5 p-md-5'>
        {step === 'about' ? (
          <OnboardingAbout
            firstName={profile?.first_name}
            onContinue={answerAbout}
          />
        ) : (
          <>
            {step === 'install' ? (
              <OnboardingHeader
                loading={loading}
                featureLoading={flagListLoading}
                organisationName={organisationDisplayName}
                projectName={projectDisplayName}
                featureName={featureName}
                caseSensitive={caseSensitive}
                onRenameOrganisation={renameOrganisation}
                onRenameProject={renameProject}
                onRenameFeature={renameFeature}
              />
            ) : (
              <>
                <header className='d-flex flex-column mx-0 gap-2'>
                  <HeadingText level={1}>
                    Now flip it and watch your app change
                  </HeadingText>
                  <BodyText muted>
                    {connection.sdkLabel
                      ? `Your app is connected with ${connection.sdkLabel}.`
                      : 'Your app is connected.'}
                  </BodyText>
                </header>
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
              </>
            )}
            {/* One place for both steps, so the chosen SDK survives connecting. */}
            <div id='onboarding-code' hidden={step === 'flip' && !showCode}>
              <ConnectPanel
                loading={loading}
                environmentKey={environmentKey}
                featureName={featureName}
                onCopyInstall={tracking.onCopyInstall}
                onCopyWire={tracking.onCopyWire}
                onCopyPrompt={tracking.onCopyPrompt}
                onSelectSdk={tracking.onSelectSdk}
                onSelectTab={tracking.onSelectTab}
              />
            </div>
            {/* Nothing to listen for until setup has made the key. */}
            {!loading && (
              <OnboardingStatusStrip
                connected={connected}
                justConnected={connection.connectedOnPage}
                celebrated={party.celebrated}
                featureName={featureName}
                enabled={flagEnabled}
                toggleBusy={!flagStateReady || isToggling}
                flagError={flagFailed}
                onToggle={handleToggleFlag}
                onRetryFlag={retryFlag}
                onLater={skipToApp}
              />
            )}
            {/* The cards open the flag's config, so they wait for it. */}
            {connected && flagId !== null && (
              <OnboardingNextSteps onSelect={goToNextStep} />
            )}
            {/* Below xl the top bar has it. */}
            {connected && (
              <div className='mt-4 d-none d-xl-block'>
                <Button className='gap-1' onClick={finishOnboarding}>
                  Go to my project
                  <ArrowRightIcon width={16} />
                </Button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default OnboardingFlow
