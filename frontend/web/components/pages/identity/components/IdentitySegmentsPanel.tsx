import Loader from 'components/Loader'
import Flex from 'components/base/grid/Flex'
import FormGroup from 'components/base/grid/FormGroup'
import Row from 'components/base/grid/Row'
import { openModal } from 'components/modals/base/Modal'
import React, { FC } from 'react'
import { PagedResponse, Segment } from 'common/types/responses'
import API from 'project/api'
import Constants from 'common/constants'
import CreateSegmentModal from 'components/modals/CreateSegment'
import Panel from 'components/base/grid/Panel'
import PanelSearch from 'components/PanelSearch'
import Utils from 'common/utils/utils'

type IdentitySegmentsPanelProps = {
  environmentId: string
  projectId: number
  segments: PagedResponse<Segment> | undefined
  isFetching: boolean
  search: string
  onSearchChange: (search: string) => void
  page: number
  onPageChange: (page: number) => void
}

export const IdentitySegmentsPanel: FC<IdentitySegmentsPanelProps> = ({
  environmentId,
  isFetching,
  onPageChange,
  onSearchChange,
  page,
  projectId,
  search,
  segments,
}) => {
  const viewSegment = (segment: Segment) => {
    API.trackEvent(Constants.events.VIEW_SEGMENT)
    openModal(
      `Segment - ${segment.name}`,
      <CreateSegmentModal
        segment={segment.id}
        readOnly
        environmentId={environmentId}
        projectId={projectId}
      />,
      'side-modal create-segment-modal',
    )
  }

  if (!segments) {
    return (
      <div className='text-center'>
        <Loader />
      </div>
    )
  }

  return (
    <FormGroup>
      <PanelSearch
        id='user-segments-list'
        className='no-pad'
        title='Segments'
        isLoading={isFetching}
        search={search}
        onChange={(e) => onSearchChange(Utils.safeParseEventValue(e))}
        itemHeight={70}
        paging={segments}
        nextPage={() => onPageChange(page + 1)}
        prevPage={() => onPageChange(page - 1)}
        goToPage={onPageChange}
        header={
          <Row className='table-header'>
            <Flex className='table-column px-3' style={{ maxWidth: '230px' }}>
              Name
            </Flex>
            <Flex className='table-column'>Description</Flex>
          </Row>
        }
        items={segments.results}
        renderRow={(segment, i) => (
          <Row
            className='list-item clickable'
            space
            key={i}
            onClick={() => viewSegment(segment)}
          >
            <Flex className='table-column px-3' style={{ maxWidth: '230px' }}>
              <span
                data-test={`segment-${i}-name`}
                className='font-weight-medium'
              >
                {segment.name}
              </span>
            </Flex>
            <Flex className='table-column list-item-subtitle'>
              {segment.description && <div>{segment.description}</div>}
            </Flex>
          </Row>
        )}
        renderNoResults={
          <Panel title='Segments' className='no-pad'>
            <div className='search-list'>
              <Row className='list-item text-muted px-3'>
                This user is not a member of any segments.
              </Row>
            </div>
          </Panel>
        }
        filterRow={(segment, searchString: string) =>
          segment.name.toLowerCase().includes(searchString.toLowerCase())
        }
      />
    </FormGroup>
  )
}
