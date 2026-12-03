import { getStore } from 'common/store'
import { featureStateService } from 'common/services/useFeatureState'
import { featureSegmentService } from 'common/services/useFeatureSegment'
import { changeRequestService } from 'common/services/useChangeRequest'
import { projectFlagService } from 'common/services/useProjectFlag'
import { Req, SortOrder } from 'common/types/requests'

// The RTK requests the save paths make, unwrapped so failures throw.

const fresh = { forceRefetch: true, subscribe: false }

export const getStoredState = (environmentId: string, id: number) =>
  getStore()
    .dispatch(
      featureStateService.endpoints.getEnvironmentFeatureStateById.initiate(
        { environmentId, id },
        fresh,
      ),
    )
    .unwrap()

export const saveState = (
  environmentId: string,
  body: Record<string, unknown>,
  id?: number,
) =>
  getStore()
    .dispatch(
      featureStateService.endpoints.saveEnvironmentFeatureState.initiate({
        body,
        environmentId,
        id,
      }),
    )
    .unwrap()

export const updateSegmentState = (id: number, body: Record<string, unknown>) =>
  getStore()
    .dispatch(
      featureStateService.endpoints.updateSegmentFeatureState.initiate({
        body,
        id,
      }),
    )
    .unwrap()

export const deleteSegmentOverride = (id: number) =>
  getStore()
    .dispatch(
      featureSegmentService.endpoints.deleteFeatureSegment.initiate({ id }),
    )
    .unwrap()

export const saveChangeRequestBody = (args: Req['saveChangeRequest']) =>
  getStore()
    .dispatch(changeRequestService.endpoints.saveChangeRequest.initiate(args))
    .unwrap()

export const getNewestFeatures = (projectId: number, environment?: number) =>
  getStore()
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
