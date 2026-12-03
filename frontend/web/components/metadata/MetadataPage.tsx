import Flex from 'components/base/grid/Flex'
import FormGroup from 'components/base/grid/FormGroup'
import Row from 'components/base/grid/Row'
import {
  closeModal,
  openConfirm,
  openModal,
} from 'components/modals/base/Modal'
import { toast } from 'project/toast'
import React, { FC, useState } from 'react'
import IconButton from 'components/base/IconButton'
import Button from 'components/base/forms/Button'
import PanelSearch from 'components/PanelSearch'
import Icon from 'components/icons/Icon'
import Panel from 'components/base/grid/Panel'
import CreateMetadataField from 'components/modals/CreateMetadataField'
import ContentTypesValues from './ContentTypesValues'
import { MetadataFieldModelField } from 'common/types/responses'
import {
  useGetMetadataFieldListQuery,
  useGetProjectMetadataFieldListQuery,
  useDeleteMetadataFieldMutation,
} from 'common/services/useMetadataField'
import PlanBasedBanner from 'components/PlanBasedAccess'
import RedirectCreateCustomFields from './RedirectCreateCustomFields'

const PAGE_SIZE = 20
const metadataWidth = [200, 150, 150, 90]
type MetadataPageType = {
  organisationId: number
  projectId?: number
}

type MergeMetadata = {
  model_fields: MetadataFieldModelField[]
  id: number
  name: string
  type: string
  description: string
  organisation: number
  project: number | null
}

const MetadataPage: FC<MetadataPageType> = ({ organisationId, projectId }) => {
  const [orgPage, setOrgPage] = useState(1)
  const [projectPage, setProjectPage] = useState(1)

  const { data: orgMetadataFieldList } = useGetMetadataFieldListQuery({
    organisation: organisationId,
    page: orgPage,
    page_size: PAGE_SIZE,
  })

  const { data: projectMetadataFieldList } =
    useGetProjectMetadataFieldListQuery(
      {
        page: projectPage,
        page_size: PAGE_SIZE,
        project_id: projectId!,
      },
      { skip: !projectId },
    )

  const [deleteMetadata] = useDeleteMetadataFieldMutation()

  const orgFields = orgMetadataFieldList?.results ?? undefined
  const projectFields = projectMetadataFieldList?.results ?? undefined

  const metadataCreatedToast = () => {
    toast('Custom Field Created')
    closeModal()
  }
  const openCreateMetadataField = () => {
    openModal(
      `Create Custom Field`,
      <CreateMetadataField
        onComplete={metadataCreatedToast}
        organisationId={organisationId}
        projectId={projectId}
        isEdit={false}
      />,
      'side-modal create-feature-modal',
    )
  }

  const editMetadata = (
    id: string,
    contentTypeList: MetadataFieldModelField[],
  ) => {
    openModal(
      `Edit Custom Field`,
      <CreateMetadataField
        isEdit={true}
        metadataModelFieldList={contentTypeList}
        id={id}
        onComplete={() => {
          toast('Custom Field Updated')
        }}
        organisationId={organisationId}
        projectId={projectId}
      />,
      'side-modal create-feature-modal',
    )
  }

  const _deleteMetadata = (id: string, name: string) => {
    openConfirm({
      body: (
        <div>
          {'Are you sure you want to delete '}
          <strong>{name}</strong>
          {' custom field?'}
        </div>
      ),
      destructive: true,
      onYes: () =>
        deleteMetadata({ id }).then(() => toast('Custom Field Deleted')),
      title: 'Delete Custom Field',
      yesText: 'Confirm',
    })
  }

  const renderFieldRow = (
    metadata: MergeMetadata,
    { readOnly }: { readOnly: boolean },
  ) => {
    const handleEdit = () =>
      editMetadata(`${metadata.id}`, metadata.model_fields)

    return (
      <Row
        space
        className={`list-item${readOnly ? '' : ' clickable cursor-pointer'}`}
        key={metadata.id}
        onClick={readOnly ? undefined : handleEdit}
      >
        <Flex className='table-column px-3'>
          <div className='d-flex align-items-center gap-x-2 mb-1'>
            <span className='font-weight-medium'>{metadata.name}</span>
            {readOnly && <span className='chip chip--xs'>Inherited</span>}
          </div>
          <ContentTypesValues
            contentTypes={metadata.model_fields}
            organisationId={organisationId}
          />
        </Flex>
        {!readOnly && (
          <div className='table-column' style={{ width: '86px' }}>
            <IconButton
              variant='secondary'
              size='large'
              aria-label={`Delete custom field ${metadata.name}`}
              id='delete-invite'
              onClick={(e) => {
                e.stopPropagation()
                _deleteMetadata(`${metadata.id}`, metadata.name)
              }}
            >
              <Icon width={20} name='trash-2' />
            </IconButton>
          </div>
        )}
      </Row>
    )
  }

  const renderTableHeader = ({ showRemove }: { showRemove: boolean }) => (
    <Row className='table-header'>
      <Flex className='table-column px-3'>Name</Flex>
      {showRemove && (
        <div className='table-column' style={{ width: metadataWidth[3] }}>
          Remove
        </div>
      )}
    </Row>
  )

  if (projectId) {
    return (
      <PlanBasedBanner className='mt-4' feature={'METADATA'} theme={'page'}>
        <Row space className='mb-2'>
          <Row>
            <h5>Custom Fields</h5>
          </Row>
          <Button className='mt-2' onClick={() => openCreateMetadataField()}>
            {'Create Custom Field'}
          </Button>
        </Row>
        <p className='fs-small lh-sm'>
          Manage project-level custom fields and view inherited organisation
          fields.{' '}
          <Button
            theme='text'
            target='_blank'
            href='https://docs.flagsmith.com/advanced-use/custom-fields/'
            className='fw-normal'
          >
            Learn more
          </Button>
        </p>

        <FormGroup className='mt-4'>
          <h6 className='mb-2'>Organisation Fields</h6>
          <PanelSearch
            id='org-fields-list'
            items={orgFields}
            header={renderTableHeader({ showRemove: false })}
            renderRow={(metadata: MergeMetadata) =>
              renderFieldRow(metadata, { readOnly: true })
            }
            paging={orgMetadataFieldList}
            nextPage={() => setOrgPage(orgPage + 1)}
            prevPage={() => setOrgPage(orgPage - 1)}
            goToPage={(p: number) => setOrgPage(p)}
            renderNoResults={
              <div className='search-list'>
                <Row className='list-item p-3 text-muted'>
                  <RedirectCreateCustomFields
                    organisationId={organisationId}
                    organisationOnly
                  />
                </Row>
              </div>
            }
          />
        </FormGroup>

        <FormGroup className='mt-4'>
          <h6 className='mb-2'>Project Fields</h6>
          <PanelSearch
            id='project-fields-list'
            items={projectFields}
            header={renderTableHeader({ showRemove: true })}
            renderRow={(metadata: MergeMetadata) =>
              renderFieldRow(metadata, { readOnly: false })
            }
            paging={projectMetadataFieldList}
            nextPage={() => setProjectPage(projectPage + 1)}
            prevPage={() => setProjectPage(projectPage - 1)}
            goToPage={(p: number) => setProjectPage(p)}
            renderNoResults={
              <div className='search-list'>
                <Row className='list-item p-3 text-muted'>
                  No project-level custom fields configured.
                </Row>
              </div>
            }
          />
        </FormGroup>
      </PlanBasedBanner>
    )
  }

  return (
    <PlanBasedBanner className='mt-4' feature={'METADATA'} theme={'page'}>
      <Row space className='mb-2'>
        <Row>
          <h5>Custom Fields</h5>
        </Row>
        <Button className='mt-2' onClick={() => openCreateMetadataField()}>
          {'Create Custom Field'}
        </Button>
      </Row>
      <p className='fs-small lh-sm'>
        Add custom fields to features, segments, environments and projects.{' '}
        <Button
          theme='text'
          target='_blank'
          href='https://docs.flagsmith.com/advanced-use/custom-fields/'
          className='fw-normal'
        >
          Learn more
        </Button>
      </p>
      <FormGroup className='mt-4'>
        <PanelSearch
          id='webhook-list'
          items={orgFields}
          header={renderTableHeader({ showRemove: true })}
          renderRow={(metadata: MergeMetadata) =>
            renderFieldRow(metadata, { readOnly: false })
          }
          paging={orgMetadataFieldList}
          nextPage={() => setOrgPage(orgPage + 1)}
          prevPage={() => setOrgPage(orgPage - 1)}
          goToPage={(p: number) => setOrgPage(p)}
          renderNoResults={
            <Panel className='no-pad' title={'Custom Fields'}>
              <div className='search-list'>
                <Row className='list-item p-3 text-muted'>
                  You currently have no custom fields configured.
                </Row>
              </div>
            </Panel>
          }
        />
      </FormGroup>
    </PlanBasedBanner>
  )
}

export default MetadataPage
