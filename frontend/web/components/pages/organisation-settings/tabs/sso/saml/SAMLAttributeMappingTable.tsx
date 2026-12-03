import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import { closeModal2, openModal2 } from 'components/modals/base/Modal'
import { toast } from 'project/toast'
import React, { FC } from 'react'
import IconButton from 'components/base/IconButton'
import PanelSearch from 'components/PanelSearch'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import Tooltip from 'components/Tooltip'
import Format from 'common/utils/format'
import {
  useDeleteSamlAttributeMappingMutation,
  useGetSamlAttributeMappingQuery,
} from 'common/services/useSamlAttributeMapping'

type SAMLAttributeMappingTableType = {
  samlConfigurationId: number
}
const SAMLAttributeMappingTable: FC<SAMLAttributeMappingTableType> = ({
  samlConfigurationId,
}) => {
  const { data } = useGetSamlAttributeMappingQuery(
    {
      saml_configuration_id: samlConfigurationId,
    },
    { skip: !samlConfigurationId },
  )

  const [deleteSamlAttribute] = useDeleteSamlAttributeMappingMutation()

  return (
    <div>
      <PanelSearch
        className='no-pad overflow-visible mt-4'
        id='features-list'
        renderSearchWithNoResults
        itemHeight={65}
        isLoading={false}
        header={
          <Row className='table-header'>
            <Flex className='table-column px-3'>
              <div className='font-weight-medium'>SAML attribute name</div>
            </Flex>
            <Flex className='table-column px-3'>
              <div className='table-column' style={{ width: '375px' }}>
                IdP attribute name
              </div>
            </Flex>
          </Row>
        }
        items={data?.results || []}
        renderRow={(attribute) => (
          <Row
            space
            className='list-item'
            key={attribute.django_attribute_name}
          >
            <Flex className='table-column px-3'>
              <div className='font-weight-medium mb-1'>
                {Format.camelCase(
                  attribute.django_attribute_name.replace(/_/g, ' '),
                )}
              </div>
            </Flex>
            <Flex className='table-column px-3'>
              <Tooltip
                title={
                  <div
                    className='table-column'
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      width: '305px',
                    }}
                  >
                    {attribute.idp_attribute_name}
                  </div>
                }
              >
                {attribute.idp_attribute_name}
              </Tooltip>
            </Flex>
            <div className='table-column'>
              <IconButton
                variant='secondary'
                size='large'
                aria-label={`Delete mapping ${attribute.idp_attribute_name}`}
                id='delete-attribute'
                data-test='delete-attribute'
                onClick={(e) => {
                  openModal2(
                    'Delete SAML attribute',
                    <div>
                      <div>
                        Are you sure you want to delete the attribute{' '}
                        <b>{`${Format.camelCase(
                          attribute.django_attribute_name.replace(/_/g, ' '),
                        )}?`}</b>
                      </div>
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
                            deleteSamlAttribute({
                              attribute_id: attribute.id,
                            }).then(() => {
                              toast('SAML attribute deleted')
                              closeModal2()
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
    </div>
  )
}
export default SAMLAttributeMappingTable
