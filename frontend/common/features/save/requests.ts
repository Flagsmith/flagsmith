import type { SaveContext } from './shared'
import { featureStateService } from 'common/services/useFeatureState'
import { featureSegmentService } from 'common/services/useFeatureSegment'
import { changeRequestService } from 'common/services/useChangeRequest'
import { projectFlagService } from 'common/services/useProjectFlag'
import { Req, SortOrder } from 'common/types/requests'

// The RTK requests the save paths make, unwrapped so failures throw.

// One-off reads: tags keep them current, so the cache needn't hold them.
const fresh = { subscribe: false }

export const getStoredState = (
  ctx: SaveContext,
  environmentId: string,
  id: number,
) =>
  ctx
    .dispatch(
      featureStateService.endpoints.getEnvironmentFeatureStateById.initiate(
        { environmentId, id },
        fresh,
      ),
    )
    .unwrap()

export const saveState = (
  ctx: SaveContext,
  environmentId: string,
  body: Record<string, unknown>,
  id?: number,
) =>
  ctx
    .dispatch(
      featureStateService.endpoints.saveEnvironmentFeatureState.initiate({
        body,
        environmentId,
        id,
      }),
    )
    .unwrap()

export const updateSegmentState = (
  ctx: SaveContext,
  id: number,
  body: Record<string, unknown>,
) =>
  ctx
    .dispatch(
      featureStateService.endpoints.updateSegmentFeatureState.initiate({
        body,
        id,
      }),
    )
    .unwrap()

export const deleteSegmentOverride = (ctx: SaveContext, id: number) =>
  ctx
    .dispatch(
      featureSegmentService.endpoints.deleteFeatureSegment.initiate({ id }),
    )
    .unwrap()

export const saveChangeRequestBody = (
  ctx: SaveContext,
  args: Req['saveChangeRequest'],
) =>
  ctx
    .dispatch(changeRequestService.endpoints.saveChangeRequest.initiate(args))
    .unwrap()

export const getNewestFeatures = (
  ctx: SaveContext,
  projectId: number,
  environment?: number,
) =>
  ctx
    .dispatch(
      projectFlagService.endpoints.getProjectFlags.initiate(
        {
          environment,
          project: `${projectId}`,
          sort_direction: SortOrder.DESC,
          sort_field: 'created_date',
        },
        fresh,
      ),
    )
    .unwrap()
