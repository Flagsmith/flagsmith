import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import React, { FC, useState } from 'react'
import IconButton from 'components/base/IconButton'

import PanelSearch from 'components/PanelSearch'
import Switch from 'components/Switch'
import Icon from 'components/icons/Icon'

import { MetadataFieldModelField } from 'common/types/responses'
type selectedContentType = {
  label: string
  value: string
  isRequired?: boolean
}

type ContentTypesMetadataFieldTableType = {
  organisationId: number
  selectedContentTypes: selectedContentType[]
  onDelete: (removed: selectedContentType) => void
  isEdit: boolean
  changeMetadataRequired: (value: string, isRequired: boolean) => void
  metadataModelFieldList: MetadataFieldModelField[]
}

type ContentTypesMetadataRowBase = Omit<
  Omit<ContentTypesMetadataFieldTableType, 'metadataModelFieldList'>,
  'selectedContentTypes'
>

type ContentTypesMetadataRowType = ContentTypesMetadataRowBase & {
  item: selectedContentType
  isEnabled: boolean
}

const ContentTypesMetadataRow: FC<ContentTypesMetadataRowType> = ({
  changeMetadataRequired,
  isEnabled,
  item,
  onDelete,
}) => {
  const [isMetadataRequired, setIsMetadataRequired] =
    useState<boolean>(isEnabled)

  const deleteRequied = (removed: selectedContentType) => {
    onDelete?.(removed)
  }
  const isRequired = (value: string, isRequired: boolean) => {
    changeMetadataRequired(value, isRequired)
    setIsMetadataRequired(!isMetadataRequired)
  }

  return (
    <Row className='list-item' key={item.value}>
      <Flex className='table-column px-3'>{item.label}</Flex>
      <div className='table-column text-center' style={{ width: '80px' }}>
        <Switch
          checked={isMetadataRequired}
          onChange={() => {
            isRequired(item.value, !isMetadataRequired)
          }}
          className='ml-0'
        />
      </div>
      <div className='table-column text-center' style={{ width: '80px' }}>
        <IconButton
          variant='secondary'
          size='large'
          aria-label={`Remove ${item.label}`}
          onClick={() => {
            deleteRequied(item)
          }}
        >
          <Icon width={20} name='trash-2' />
        </IconButton>
      </div>
    </Row>
  )
}

const ContentTypesMetadataFieldTable: FC<
  ContentTypesMetadataFieldTableType
> = ({
  changeMetadataRequired,
  isEdit,
  onDelete,
  organisationId,
  selectedContentTypes,
}) => {
  return (
    <PanelSearch
      id='content-types-list'
      className='mt-4 no-pad mb-2'
      header={
        <Row className='table-header'>
          <Flex className='table-column px-3' style={{ 'minWidth': '310px' }}>
            Entity
          </Flex>
          <div className='table-column text-center' style={{ width: '80px' }}>
            Required
          </div>
          <div className='table-column text-center' style={{ width: '80px' }}>
            Remove
          </div>
        </Row>
      }
      items={selectedContentTypes}
      renderRow={(s) => (
        <ContentTypesMetadataRow
          item={s}
          isEdit={isEdit}
          organisationId={organisationId}
          onDelete={onDelete}
          changeMetadataRequired={changeMetadataRequired}
          isEnabled={s.isRequired!}
        />
      )}
    />
  )
}

export default ContentTypesMetadataFieldTable
