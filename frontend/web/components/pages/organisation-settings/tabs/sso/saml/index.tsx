import Flex from 'components/base/grid/Flex'
import FormGroup from 'components/base/grid/FormGroup'
import Row from 'components/base/grid/Row'
import { closeModal, openModal } from 'components/modals/base/Modal'
import { toast } from 'project/toast'
import React, { FC } from 'react'
import IconButton from 'components/base/IconButton'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import PanelSearch from 'components/PanelSearch'
import PageTitle from 'components/PageTitle'
import Switch from 'components/Switch'
import {
  useDeleteSamlConfigurationMutation,
  useGetSamlConfigurationsQuery,
} from 'common/services/useSamlConfiguration'
import CreateSAML from './modals/CreateSAML'

type SamlSectionProps = {
  organisationId: number
}

const SamlSection: FC<SamlSectionProps> = ({ organisationId }) => {
  const { data } = useGetSamlConfigurationsQuery({
    organisation_id: organisationId,
  })
  const [deleteSamlConfiguration] = useDeleteSamlConfigurationMutation()
  const openCreateSAML = (
    title: string,
    organisationId: number,
    name?: string,
  ) => {
    openModal(
      title,
      <CreateSAML organisationId={organisationId} samlName={name || ''} />,
      'p-0 side-modal',
    )
  }

  return (
    <div className='mt-4 mb-4'>
      <PageTitle
        level={2}
        title={'SAML Configurations'}
        cta={
          <Button
            className='text-right'
            onClick={() => {
              openCreateSAML('Create SAML configuration', organisationId)
            }}
          >
            {'Create a SAML configuration'}
          </Button>
        }
      />

      <FormGroup>
        <PanelSearch
          className='no-pad overflow-visible'
          id='features-list'
          renderSearchWithNoResults
          itemHeight={65}
          isLoading={false}
          filterRow={(samlConf, search: string) =>
            samlConf.name.toLowerCase().indexOf(search) > -1
          }
          header={
            <Row className='table-header'>
              <Flex className='table-column'>
                <div className='font-weight-medium'>Configuration name</div>
              </Flex>
              <div
                className='table-column d-none d-md-block'
                style={{ width: '150px' }}
              >
                Allow IdP-initiated
              </div>
              <div style={{ width: 90 }} className='table-column'>
                Action
              </div>
            </Row>
          }
          items={data?.results || []}
          renderRow={(samlConf) => (
            <Row
              onClick={() => {
                openCreateSAML(
                  'Update SAML configuration',
                  organisationId,
                  samlConf.name,
                )
              }}
              space
              className='list-item py-2 py-md-0 clickable cursor-pointer'
              key={samlConf.name}
            >
              <Flex className='table-column px-3'>
                <div className='font-weight-medium mb-1'>{samlConf.name}</div>
              </Flex>
              <div
                className='table-column d-none d-md-flex gap-4 align-items-center'
                style={{ width: '150px' }}
              >
                <Switch checked={samlConf.allow_idp_initiated} />
              </div>
              <div className='table-column' style={{ width: 90 }}>
                <IconButton
                  variant='secondary'
                  size='large'
                  aria-label={`Delete SAML configuration ${samlConf.name}`}
                  id='delete-invite'
                  onClick={(e) => {
                    openModal(
                      'Delete SAML configuration',
                      <div>
                        <div>
                          Are you sure you want to delete the SAML
                          configuration?
                        </div>
                        <div className='text-right'>
                          <Button
                            className='mr-2'
                            onClick={() => {
                              closeModal()
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            theme='danger'
                            onClick={() => {
                              deleteSamlConfiguration({
                                name: samlConf.name,
                              }).then(() => {
                                toast('SAML configuration deleted')
                                closeModal()
                              })
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>,
                    )
                    e.stopPropagation()
                    e.preventDefault()
                  }}
                >
                  <Icon name='trash-2' width={20} />
                </IconButton>
              </div>
            </Row>
          )}
        />
      </FormGroup>
    </div>
  )
}

export default SamlSection
