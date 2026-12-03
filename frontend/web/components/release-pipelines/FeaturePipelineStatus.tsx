import Row from 'components/base/grid/Row'
import {
  useGetReleasePipelineQuery,
  useGetReleasePipelinesQuery,
} from 'common/services/useReleasePipelines'
import Accordion from 'components/base/Accordion'
import { useMemo } from 'react'

import StageStatus from './StageStatus'
import Utils from 'common/utils/utils'

interface FeaturePipelineStatusProps {
  featureId: number
  projectId: string
}

const FeaturePipelineStatus = ({
  featureId,
  projectId,
}: FeaturePipelineStatusProps) => {
  const isReleasePipelineEnabled =
    Utils.getFlagsmithHasFeature('release_pipelines')
  const { data: releasePipelines } = useGetReleasePipelinesQuery(
    {
      page_size: 100,
      projectId: Number(projectId),
      q: 'name',
    },
    {
      skip: !projectId || !isReleasePipelineEnabled,
    },
  )
  const matchingReleasePipeline = useMemo(
    () =>
      releasePipelines?.results?.find((pipeline) =>
        pipeline.features?.includes(featureId),
      ),
    [releasePipelines, featureId],
  )

  const { data: releasePipeline } = useGetReleasePipelineQuery(
    {
      pipelineId: matchingReleasePipeline?.id ?? NaN,
      projectId: Number(projectId),
    },
    {
      skip: !matchingReleasePipeline?.id,
    },
  )

  const stages = releasePipeline?.stages
  const totalStages = (stages?.length ?? 0) + 1

  const stageHasFeature = useMemo(
    () =>
      stages?.find((stage) => {
        const stageFeatureIds = Object.keys(stage.features ?? {})
        return stageFeatureIds.includes(featureId.toString())
      }),
    [stages, featureId],
  )

  const featureInStage = useMemo(
    () => stageHasFeature?.features?.[featureId],
    [stageHasFeature, featureId],
  )

  if (!stages || !isReleasePipelineEnabled) return null

  return (
    <Accordion title='Release Pipeline'>
      <Row className='flex align-items-start justify-content-between'>
        {stages?.map((stage) => (
          <StageStatus
            key={stage.id}
            stageOrder={stage.order}
            stageName={stage.name}
            stageEnvironment={stage.environment}
            stageActions={stage.actions}
            stageTrigger={stage.trigger}
            totalStages={totalStages}
            featureInStage={
              stageHasFeature?.order === stage.order
                ? featureInStage
                : undefined
            }
            isCompleted={stage.order < (stageHasFeature?.order ?? -1)}
          />
        ))}
        <StageStatus
          stageOrder={totalStages - 1}
          stageName='Done'
          totalStages={totalStages}
        />
      </Row>
    </Accordion>
  )
}

export default FeaturePipelineStatus
