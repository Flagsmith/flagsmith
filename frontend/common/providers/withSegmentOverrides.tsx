import React, { ComponentType, useEffect, useState } from 'react'
import cloneDeep from 'lodash/cloneDeep'
import { skipToken } from '@reduxjs/toolkit/query'
import { useCurrentEnvironment } from 'common/hooks/useCurrentProject'
import { useOnFeatureSaved } from 'common/hooks/useFeatureList'
import { useGetFeatureSegmentsQuery } from 'common/services/useFeatureSegment'
import { useGetFeatureStatesQuery } from 'common/services/useFeatureState'
import { useGetSegmentsQuery } from 'common/services/useSegment'
import {
  buildSegmentOverrides,
  SegmentOverrideRow,
} from 'common/features/segmentOverrides'
import {
  ChangeRequest,
  MultivariateFeatureStateValue,
  ProjectFlag,
} from 'common/types/responses'

type WithSegmentOverridesProps = {
  environmentId: string
  projectFlag?: ProjectFlag
  changeRequest?: ChangeRequest
  newSegmentOverrides?: SegmentOverrideRow[]
  [key: string]: unknown
}

// Loads a feature's segment overrides for the modal to edit, and reloads
// them after each save.
export default function withSegmentOverrides(
  WrappedComponent: ComponentType<any>,
): ComponentType<any> {
  const WithSegmentOverrides = (props: WithSegmentOverridesProps) => {
    const { changeRequest, environmentId, newSegmentOverrides, projectFlag } =
      props
    const environment = useCurrentEnvironment(environmentId)
    const args =
      projectFlag && environment
        ? { environment: environment.id, feature: projectFlag.id }
        : skipToken
    const { data: featureSegments, refetch: refetchSegments } =
      useGetFeatureSegmentsQuery(args)
    const { data: featureStates, refetch: refetchStates } =
      useGetFeatureStatesQuery(args)
    const { data: segments } = useGetSegmentsQuery(
      projectFlag && changeRequest?.change_sets
        ? { page_size: 1000, projectId: projectFlag.project }
        : skipToken,
    )

    const [segmentOverrides, setSegmentOverrides] =
      useState<SegmentOverrideRow[]>()
    const [originalSegmentOverrides, setOriginalSegmentOverrides] =
      useState<SegmentOverrideRow[]>()
    const [environmentVariations, setEnvironmentVariations] =
      useState<MultivariateFeatureStateValue[]>()

    useOnFeatureSaved(() => {
      if (args === skipToken) return
      refetchSegments()
      refetchStates()
    })

    // Rebuilt from each load, which drops unsaved edits as the HOC always did.
    useEffect(() => {
      if (!featureSegments || !featureStates) return
      const overrides = buildSegmentOverrides({
        changeRequest,
        featureSegments: featureSegments.results,
        featureStates: featureStates.results,
        newSegmentOverrides,
        segments: segments?.results,
      })
      setSegmentOverrides(overrides)
      setOriginalSegmentOverrides(cloneDeep(overrides))
      setEnvironmentVariations(
        featureStates.results.find((v) => !v.feature_segment && !v.identity)
          ?.multivariate_feature_state_values,
      )
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [featureSegments, featureStates, segments])

    const removeMultivariateOption = (id: number) =>
      setSegmentOverrides((prev) =>
        prev?.map((v) => ({
          ...v,
          multivariate_options: v.multivariate_options?.filter(
            (m: MultivariateFeatureStateValue) =>
              m.multivariate_feature_option !== id,
          ),
        })),
      )

    return (
      <WrappedComponent
        updateSegments={setSegmentOverrides}
        onEnvironmentVariationsChange={setEnvironmentVariations}
        removeMultivariateOption={removeMultivariateOption}
        {...props}
        environmentVariations={environmentVariations}
        originalSegmentOverrides={originalSegmentOverrides}
        segmentOverrides={segmentOverrides}
      />
    )
  }
  return WithSegmentOverrides
}
