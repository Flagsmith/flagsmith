import Flex from './base/grid/Flex'
import FormGroup from './base/grid/FormGroup'
import Row from './base/grid/Row'
import { closeModal2, openModal2 } from './modals/base/Modal'
import { toast } from 'project/toast'
import React, { FC, useEffect } from 'react'
import IconButton from './base/IconButton'
import PanelSearch from './PanelSearch'
import Button from './base/forms/Button'
import Icon from './icons/Icon'
import {
  useGetExternalResourcesQuery,
  useDeleteExternalResourceMutation,
} from 'common/services/useExternalResource'
import { ExternalResource } from 'common/types/responses'
import Constants from 'common/constants'
import Tooltip from './Tooltip'

export type ExternalResourcesTableBase = {
  featureId: string
  projectId: string
  organisationId: string
}

type ExternalResourcesTableType = ExternalResourcesTableBase & {
  setSelectedResources: (r: ExternalResource[]) => void
}

type ExternalResourceRowType = {
  featureId: string
  projectId: string
  externalResource: ExternalResource
}

const ExternalResourceRow: FC<ExternalResourceRowType> = ({
  externalResource,
  featureId,
  projectId,
}) => {
  const [deleteExternalResource, { isSuccess: isDeleted }] =
    useDeleteExternalResourceMutation()

  useEffect(() => {
    if (isDeleted) {
      toast('Link deleted')
    }
  }, [isDeleted])
  return (
    <Row className='list-item' key={externalResource?.id}>
      <div className='table-column text-start' style={{ width: '100px' }}>
        <div className='font-weight-medium mb-1'>
          {
            Constants.resourceTypes[
              externalResource?.type as keyof typeof Constants.resourceTypes
            ].label
          }
        </div>
      </div>
      <Flex className='table-column'>
        <Row className='font-weight-medium'>
          <Button
            theme='text'
            href={`${externalResource?.url}`}
            target='_blank'
            className='fw-normal ml-1 mt-1'
          >
            <Tooltip
              title={
                <Row>
                  <span>{externalResource?.metadata?.title}</span>
                  <span className='ml-2'>
                    {`(#${externalResource?.url.replace(/\D/g, '')})`}
                  </span>
                  <div className='ml-2 mb-1'>
                    <Icon name='open-external-link' width={14} fill='#6837fc' />
                  </div>
                </Row>
              }
              place='right'
            >
              {`${externalResource?.url}`}
            </Tooltip>
          </Button>
        </Row>
      </Flex>
      <div className='table-column text-center' style={{ width: '80px' }}>
        <div className='font-weight-medium mb-1 text-capitalize'>
          {externalResource?.metadata?.state}
        </div>
      </div>
      <div className='table-column text-center' style={{ width: '80px' }}>
        <IconButton
          variant='secondary'
          size='large'
          aria-label={`Unlink ${externalResource?.url}`}
          onClick={() =>
            openModal2(
              'Unlink External Resources',
              <div>
                <label>
                  {`Are you sure you want to unlink your ${
                    Constants.resourceTypes[
                      externalResource?.type as keyof typeof Constants.resourceTypes
                    ].label
                  } ${externalResource?.metadata?.title}?`}
                </label>
                <div className='text-right'>
                  <Button
                    className='mr-2'
                    onClick={() => {
                      closeModal2()
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    theme='danger'
                    onClick={() => {
                      deleteExternalResource({
                        external_resource_id: `${externalResource?.id}`,
                        feature_id: Number(featureId),
                        project_id: Number(projectId),
                      }).then(() => {
                        closeModal2()
                      })
                    }}
                  >
                    Unlink
                  </Button>
                </div>
              </div>,
            )
          }
        >
          <Icon name='trash-2' width={20} />
        </IconButton>
      </div>
    </Row>
  )
}

const ExternalResourcesTable: FC<ExternalResourcesTableType> = ({
  featureId,
  projectId,
  setSelectedResources,
}) => {
  const { data } = useGetExternalResourcesQuery({
    feature_id: Number(featureId),
    project_id: Number(projectId),
  })

  useEffect(() => {
    if (data?.results) {
      setSelectedResources(data.results)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  return (
    <>
      <PanelSearch
        className='no-pad overflow-visible mt-4'
        items={data?.results}
        header={
          <Row className='table-header'>
            <div className='table-column' style={{ width: '100px' }}>
              Type
            </div>
            <Flex className='table-column px-3'>Name</Flex>
            <div
              className='table-column text-center'
              style={{ width: '240px' }}
            >
              Status
            </div>
          </Row>
        }
        renderRow={(v) => (
          <ExternalResourceRow
            key={v.id}
            featureId={featureId}
            projectId={projectId}
            externalResource={v}
          />
        )}
        renderNoResults={
          <FormGroup className='text-center mt-4'>
            You have no external resources linked for this feature.
          </FormGroup>
        }
      />
    </>
  )
}

export default ExternalResourcesTable
