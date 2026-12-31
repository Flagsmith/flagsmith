import { useEffect, useMemo, useRef, useState } from 'react'
import API from 'project/api'
import Constants from 'common/constants'
import type { ConnectTab } from 'components/connect/ConnectPanel'
import type { SdkLang } from 'components/connect/sdkLangs'
import type { OnboardingNextStep } from 'components/pages/onboarding/OnboardingNextSteps'
import {
  getAboutTraits,
  OnboardingAboutAnswers,
} from 'components/pages/onboarding/OnboardingAbout'
import { skippedExtra } from './onboardingEvents'
import type { OnboardingConnection } from './useOnboardingConnection'
import type { OnboardingToggleResult } from './useOnboardingFlag'
import type { OnboardingStep } from 'components/pages/onboarding/onboardingStep'

type OnboardingEvent = { category: string; event: string }
type TrackExtra = Record<string, string | number | boolean | null>
type OnboardingSnippet = 'install' | 'wire'

type UseOnboardingTrackingArgs = {
  connection: OnboardingConnection
  environmentId: number | undefined
  organisationId: number | null
  projectId: number | null
  // Setup finished, so the page is usable.
  ready: boolean
  // Null while the connection is still being checked.
  step: OnboardingStep | null
}

// Every onboarding event, with the ids that tie it to one setup.
export const useOnboardingTracking = ({
  connection,
  environmentId,
  organisationId,
  projectId,
  ready,
  step,
}: UseOnboardingTrackingArgs) => {
  // Memoised so the connection effect below doesn't re-run every render.
  const diagnosticIds = useMemo(
    () => ({
      environment_id: environmentId,
      organisation_id: organisationId,
      project_id: projectId,
    }),
    [environmentId, organisationId, projectId],
  )
  const track = (event: OnboardingEvent, extra: TrackExtra = {}) =>
    API.trackEvent({ ...event, extra: { ...diagnosticIds, ...extra } })

  // Once per step per visit, so drop-off between steps shows in a funnel.
  const viewedSteps = useRef(new Set<OnboardingStep>())
  useEffect(() => {
    if (!step || viewedSteps.current.has(step)) return
    viewedSteps.current.add(step)
    API.trackEvent({
      ...Constants.events.ONBOARDING_STEP_VIEWED,
      extra: { ...diagnosticIds, step },
    })
  }, [step, diagnosticIds])

  // Session-only: a reload resets the checklist. Fine for onboarding.
  const [installCopied, setInstallCopied] = useState(false)
  const [snippetCopied, setSnippetCopied] = useState(false)
  const [promptCopied, setPromptCopied] = useState(false)

  // Skip timing counts from when the page is usable, not from mount.
  const readyAt = useRef<number | null>(null)
  useEffect(() => {
    if (ready && readyAt.current === null) {
      readyAt.current = performance.now()
    }
  }, [ready])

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

  const trackSnippetCopied = (snippet: OnboardingSnippet, sdk: string) =>
    track(Constants.events.ONBOARDING_SNIPPET_COPIED, { sdk, snippet })

  return {
    diagnosticIds,
    onCopyInstall: (sdk: string) => {
      trackSnippetCopied('install', sdk)
      setInstallCopied(true)
    },
    onCopyPrompt: () => {
      track(Constants.events.ONBOARDING_AI_CONNECT)
      setPromptCopied(true)
    },
    onCopyWire: (sdk: string) => {
      trackSnippetCopied('wire', sdk)
      setSnippetCopied(true)
    },
    onSelectSdk: (lang: SdkLang) =>
      track(Constants.events.ONBOARDING_SDK_SELECTED, { sdk: lang.label }),
    onSelectTab: (tab: ConnectTab) =>
      track(Constants.events.ONBOARDING_CONNECT_TAB_SELECTED, { tab }),
    // A skipped question records 'skipped', so it stays in a breakdown by role.
    trackAboutAnswered: (answers: OnboardingAboutAnswers) => {
      API.trackTraits(getAboutTraits(answers))
      track(Constants.events.ONBOARDING_ABOUT_ANSWERED, answers)
    },
    trackFinished: () => track(Constants.events.ONBOARDING_GO_TO_PROJECT),
    trackNextStep: (step: OnboardingNextStep) =>
      track(Constants.events.ONBOARDING_NEXT_STEP_SELECTED, { step }),
    trackSkipped: () =>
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
      ),
    trackToggle: (result: OnboardingToggleResult, enabled: boolean) => {
      if (result === 'skipped') return
      track(
        result === 'toggled'
          ? Constants.events.ONBOARDING_FLAG_TOGGLED
          : Constants.events.ONBOARDING_FLAG_TOGGLE_FAILED,
        { enabled },
      )
    },
  }
}
