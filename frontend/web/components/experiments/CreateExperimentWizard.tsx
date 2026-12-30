import { FC, useCallback, useEffect, useMemo, useState } from 'react'
import { useTrackCreateFormOpened } from 'common/hooks/useTrackCreateFormOpened'
import {
  ExpectedDirection,
  ExperimentAudienceMatch,
  Metric,
  ProjectFlag,
} from 'common/types/responses'
import {
  useCreateExperimentMutation,
  useStartExperimentMutation,
} from 'common/services/useExperiment'
import {
  ENABLE_EXPERIMENT_LIFECYCLE,
  METRIC_DIRECTION_TO_EXPECTED_DIRECTION,
} from './constants'
import WizardStepper, { WizardStep } from 'components/base/WizardStepper'
import WizardNavButtons from './WizardNavButtons'
import LivePreviewPanel from './LivePreviewPanel'
import SetupStep from './steps/SetupStep'
import RolloutStep from './steps/RolloutStep'
import {
  AudienceSegment,
  VariationSplitEntry,
  buildAudienceDescription,
  buildRolloutBody,
  getControlPercentage,
  getEvenSplit,
  toAudiencePayload,
  toRolloutFeatureValue,
} from './rollout'
import { getApiErrorMessage } from 'common/utils/apiErrorMessage'
import isValidPercentage from 'common/utils/isValidPercentage'
import MeasurementStep from './steps/MeasurementStep'
import ReviewStep from './steps/ReviewStep'

const STEPS: WizardStep[] = [
  {
    subtitle: 'Name, hypothesis, and the flag to experiment on',
    title: 'Setup',
  },
  {
    subtitle: "Choose the audience, how much traffic enters and how it's split",
    title: 'Rollout configuration',
  },
  {
    subtitle: 'Pick the metrics that determine success',
    title: 'Measurement',
  },
  {
    subtitle: 'Review your configuration and launch',
    title: 'Review & Launch',
  },
]
const TOTAL_STEPS = STEPS.length
const MEASUREMENT_STEP = 2
const SHOW_LIVE_PREVIEW = false

type CreateExperimentWizardProps = {
  environmentId: string
  projectId: number
  onCreated: () => void
}

const CreateExperimentWizard: FC<CreateExperimentWizardProps> = ({
  environmentId,
  onCreated,
  projectId,
}) => {
  useTrackCreateFormOpened('experiment')
  const [currentStep, setCurrentStep] = useState(0)
  const [name, setName] = useState('')
  const [hypothesis, setHypothesis] = useState('')
  const [selectedFeature, setSelectedFeature] = useState<ProjectFlag | null>(
    null,
  )
  const [selectedMetric, setSelectedMetric] = useState<Metric | null>(null)
  const [expectedDirection, setExpectedDirection] =
    useState<ExpectedDirection | null>(null)
  const [rolloutPercentage, setRolloutPercentage] = useState(100)
  const [variationSplit, setVariationSplit] = useState<VariationSplitEntry[]>(
    [],
  )
  const [audienceSegments, setAudienceSegments] = useState<AudienceSegment[]>(
    [],
  )
  const [audienceMatch, setAudienceMatch] =
    useState<ExperimentAudienceMatch>('any')
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())

  useEffect(() => {
    setVariationSplit(
      selectedFeature ? getEvenSplit(selectedFeature.multivariate_options) : [],
    )
  }, [selectedFeature])

  const [createExperiment, { isLoading: isCreating }] =
    useCreateExperimentMutation()
  const [startExperiment, { isLoading: isStarting }] =
    useStartExperimentMutation()
  const isSubmitting = isCreating || isStarting

  const isStep1Valid = useMemo(
    () =>
      name.trim().length > 0 &&
      hypothesis.trim().length > 0 &&
      selectedFeature !== null,
    [name, hypothesis, selectedFeature],
  )

  const isMeasurementValid =
    selectedMetric !== null && expectedDirection !== null

  const controlPercentage = getControlPercentage(variationSplit)
  const isRolloutValid =
    isValidPercentage(rolloutPercentage) && isValidPercentage(controlPercentage)

  const stepValidity: Record<number, boolean> = {
    0: isStep1Valid,
    1: isRolloutValid,
    3: isStep1Valid && isRolloutValid && isMeasurementValid,
    [MEASUREMENT_STEP]: isMeasurementValid,
  }
  const canContinue = stepValidity[currentStep] ?? true

  const handleMetricSelect = useCallback((metric: Metric) => {
    setSelectedMetric(metric)
    setExpectedDirection(
      METRIC_DIRECTION_TO_EXPECTED_DIRECTION[metric.direction],
    )
  }, [])

  const handleContinue = useCallback(() => {
    if (currentStep < TOTAL_STEPS - 1) {
      setCompletedSteps((prev) => new Set(prev).add(currentStep))
      setCurrentStep(currentStep + 1)
    }
  }, [currentStep])

  const handleBack = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }, [currentStep])

  const handleStepClick = useCallback(
    (step: number) => {
      if (completedSteps.has(step) || step < currentStep) {
        setCurrentStep(step)
      }
    },
    [completedSteps, currentStep],
  )

  const doCreate = useCallback(async () => {
    if (!selectedFeature || !selectedMetric || !expectedDirection) return
    try {
      const controlValue =
        selectedFeature.environment_feature_state?.feature_state_value ?? ''
      const experiment = await createExperiment({
        body: {
          experiment_rollout: buildRolloutBody({
            audience: toAudiencePayload(audienceSegments, audienceMatch),
            enabled: false,
            featureStateValue: toRolloutFeatureValue(controlValue),
            rolloutPercentage,
            variationSplit,
          }),
          feature: selectedFeature.id,
          hypothesis: hypothesis.trim(),
          metrics: [
            {
              expected_direction: expectedDirection,
              metric: selectedMetric.id,
            },
          ],
          name: name.trim(),
        },
        environmentId,
      }).unwrap()
      // Auto-start to skip draft status when lifecycle states are disabled.
      if (!ENABLE_EXPERIMENT_LIFECYCLE) {
        try {
          await startExperiment({
            environmentId,
            experimentId: experiment.id,
          }).unwrap()
        } catch {
          toast(
            'Experiment created but failed to start. You can start it manually from the experiment page.',
            'danger',
          )
          onCreated()
          return
        }
      }
      toast('Experiment created and started')
      onCreated()
    } catch (error) {
      toast(getApiErrorMessage(error, 'Failed to create experiment'), 'danger')
    }
  }, [
    audienceMatch,
    audienceSegments,
    createExperiment,
    environmentId,
    expectedDirection,
    hypothesis,
    name,
    onCreated,
    rolloutPercentage,
    selectedFeature,
    selectedMetric,
    startExperiment,
    variationSplit,
  ])

  const handleLaunch = useCallback(() => {
    if (!selectedFeature || !isMeasurementValid) return
    openConfirm({
      body: (
        <span>
          This will start serving variations of{' '}
          <strong>{selectedFeature.name}</strong> to{' '}
          <strong>
            {rolloutPercentage}% of{' '}
            {buildAudienceDescription({
              match: audienceMatch,
              segments: audienceSegments,
            })}
            {!audienceSegments.length && ' in the environment'}
          </strong>
          . While the experiment is running, the flag value will not be
          editable.
        </span>
      ),
      noText: 'Cancel',
      onYes: doCreate,
      title: 'Create experiment?',
      yesText: 'Create',
    })
  }, [
    selectedFeature,
    isMeasurementValid,
    rolloutPercentage,
    doCreate,
    audienceMatch,
    audienceSegments,
  ])

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <SetupStep
            name={name}
            hypothesis={hypothesis}
            selectedFeature={selectedFeature}
            projectId={projectId}
            environmentId={environmentId}
            onNameChange={setName}
            onHypothesisChange={setHypothesis}
            onFeatureSelect={setSelectedFeature}
          />
        )
      case 1:
        return (
          <RolloutStep
            selectedFeature={selectedFeature}
            projectId={projectId}
            environmentId={environmentId}
            rolloutPercentage={rolloutPercentage}
            variationSplit={variationSplit}
            audienceSegments={audienceSegments}
            audienceMatch={audienceMatch}
            onRolloutChange={setRolloutPercentage}
            onSplitChange={setVariationSplit}
            onAudienceSegmentsChange={setAudienceSegments}
            onAudienceMatchChange={setAudienceMatch}
          />
        )
      case 2:
        return (
          <MeasurementStep
            environmentId={environmentId}
            selectedMetric={selectedMetric}
            expectedDirection={expectedDirection}
            onMetricSelect={handleMetricSelect}
            onExpectedDirectionChange={setExpectedDirection}
          />
        )
      case 3:
        return (
          <ReviewStep
            name={name}
            hypothesis={hypothesis}
            selectedFeature={selectedFeature}
            selectedMetric={selectedMetric}
            expectedDirection={expectedDirection}
            rolloutPercentage={rolloutPercentage}
            variationSplit={variationSplit}
            audienceSegments={audienceSegments}
            audienceMatch={audienceMatch}
            onEditSetup={() => setCurrentStep(0)}
            onEditMeasurement={() => setCurrentStep(MEASUREMENT_STEP)}
            onEditRollout={() => setCurrentStep(1)}
          />
        )
      default:
        return null
    }
  }

  return (
    <div className='d-flex gap-4'>
      <WizardStepper
        aria-label='Experiment setup'
        steps={STEPS}
        currentStep={currentStep}
        completedSteps={completedSteps}
        onStepClick={handleStepClick}
      />
      <div className='flex-fill' style={{ minWidth: 0 }}>
        {renderStep()}
        <WizardNavButtons
          currentStep={currentStep}
          totalSteps={TOTAL_STEPS}
          canContinue={canContinue}
          isSubmitting={isSubmitting}
          onBack={handleBack}
          onContinue={handleContinue}
          onLaunch={handleLaunch}
        />
      </div>
      {SHOW_LIVE_PREVIEW && <LivePreviewPanel />}
    </div>
  )
}

export default CreateExperimentWizard
