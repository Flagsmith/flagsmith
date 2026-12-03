import { useAppDispatch } from 'common/hooks/useAppDispatch'
import React, { FC } from 'react'
import IconButton from 'components/base/IconButton'
import { useGetSegmentQuery } from 'common/services/useSegment'
import { useHistory, useRouteMatch } from 'react-router-dom'
import CreateSegment from 'components/modals/CreateSegment'
import { getCurrentEnvironment } from 'common/hooks/useCurrentProject'
import Breadcrumb from 'components/Breadcrumb'
import { useHasPermission } from 'common/providers/Permission'
import Icon from 'components/icons/Icon'
import { handleRemoveSegment } from 'components/modals/ConfirmRemoveSegment'
import SegmentSelect from 'components/SegmentSelect'
import Utils from 'common/utils/utils'
import { ProjectPermission } from 'common/types/permissions.types'

type SegmentPageType = {}

const SegmentPage: FC<SegmentPageType> = ({}) => {
  const dispatch = useAppDispatch()
  const route = useRouteMatch<{ id: string; projectId: string }>()
  const { id, projectId } = route.params
  const history = useHistory()
  const environmentId = getCurrentEnvironment(undefined)?.api_key
  const { data: segment } = useGetSegmentQuery({
    id: Number(id),
    projectId: Number(projectId),
  })

  const { permission: manageSegmentsPermission } = useHasPermission({
    id: projectId,
    level: 'project',
    permission: ProjectPermission.MANAGE_SEGMENTS,
  })

  const onRemoveSegment = () => {
    handleRemoveSegment(dispatch, projectId, segment!, () => {
      history.replace(`/project/${projectId}/segments`)
    })
  }
  return (
    <div
      data-test='segment-page'
      id='segment-page'
      className='app-container container-fluid mt-3'
    >
      <Breadcrumb
        items={[
          {
            title: 'Segments',
            url: `/project/${projectId}/segments/`,
          },
        ]}
        isCurrentPageMuted={false}
        currentPage={
          <div className='d-flex flex-1 align-items-center justify-content-between'>
            <span style={{ width: 180 }} className='d-inline-block'>
              <SegmentSelect
                onChange={(v) =>
                  history.replace(
                    `/project/${projectId}/segments/${v.value}?${Utils.toParam(
                      Utils.fromParam(),
                    )}`,
                  )
                }
                className='react-select select-xsm'
                value={parseInt(id)}
                projectId={projectId}
              />
            </span>
            {Utils.renderWithPermission(
              manageSegmentsPermission,
              'Manage Segments',
              <IconButton
                variant='secondary'
                size='large'
                aria-label='Delete segment'
                data-test='remove-segment-btn'
                disabled={!manageSegmentsPermission}
                onClick={onRemoveSegment}
              >
                <Icon width={20} name='trash-2' />
              </IconButton>,
            )}
          </div>
        }
      />

      <div className='mt-3'>
        <CreateSegment
          segment={parseInt(id)}
          readOnly={!manageSegmentsPermission}
          projectId={projectId}
          environmentId={environmentId!}
        />
      </div>
    </div>
  )
}

export default SegmentPage
