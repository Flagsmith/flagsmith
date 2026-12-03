import Select from 'components/Select'
import { closeModal } from './base/Modal'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import React, { FC, useEffect, useState } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import Utils from 'common/utils/utils'
import InputGroup from 'components/base/forms/InputGroup'
import Button from 'components/base/forms/Button'
import SupportedContentTypesSelect, {
  SelectContentTypesType,
} from 'components/metadata/SupportedContentTypesSelect'

import {
  metadataService,
  useCreateMetadataFieldMutation,
  useGetMetadataFieldQuery,
  useUpdateMetadataFieldMutation,
} from 'common/services/useMetadataField'

import { useGetSupportedContentTypeQuery } from 'common/services/useSupportedContentType'

import {
  useCreateMetadataModelFieldMutation,
  useUpdateMetadataModelFieldMutation,
  useDeleteMetadataModelFieldMutation,
} from 'common/services/useMetadataModelField'
import {
  ContentType,
  MetadataFieldModelField,
  isRequiredFor,
} from 'common/types/responses'
import ErrorMessage from 'components/ErrorMessage'

type CreateMetadataFieldType = {
  id?: string
  isEdit: boolean
  metadataModelFieldList?: MetadataFieldModelField[]
  onComplete?: () => void
  organisationId: number
  projectId?: number
}

type QueryBody = {
  content_type: number
  field: number
  is_required_for: isRequiredFor[]
}

type Query = {
  body: QueryBody
  id?: number
  organisation_id: number
}

type MetadataType = {
  id: number
  value: string
  label: string
}

type metadataFieldUpdatedSelectListType = MetadataFieldModelField & {
  field: number
  removed: boolean
  new: boolean
}

enum MetadataContentType {
  ORGANISATION = 'organisation',
  PROJECT = 'project',
}

const CreateMetadataField: FC<CreateMetadataFieldType> = ({
  id,
  isEdit,
  metadataModelFieldList,
  onComplete,
  organisationId,
  projectId,
}) => {
  const dispatch = useAppDispatch()
  const metadataTypes: MetadataType[] = [
    { id: 1, label: 'int', value: 'int' },
    { id: 2, label: 'string', value: 'str' },
    { id: 3, label: 'boolean', value: 'bool' },
    { id: 4, label: 'url', value: 'url' },
    { id: 5, label: 'multiline string', value: 'multiline_str' },
  ]
  const { data, isLoading } = useGetMetadataFieldQuery(
    id ? { organisation_id: Number(id) } : skipToken,
  )

  const { data: supportedContentTypes } = useGetSupportedContentTypeQuery({
    organisation_id: organisationId,
  })
  const [createMetadataField, { error: errorCreating }] =
    useCreateMetadataFieldMutation()
  const [updateMetadataField] = useUpdateMetadataFieldMutation()

  const [createMetadataModelField] = useCreateMetadataModelFieldMutation()
  const [updateMetadataModelField] = useUpdateMetadataModelFieldMutation()

  const [deleteMetadataModelField] = useDeleteMetadataModelFieldMutation()
  const metadataContentType: ContentType | null | undefined =
    supportedContentTypes &&
    Utils.getContentType(
      supportedContentTypes,
      'model',
      projectId
        ? MetadataContentType.PROJECT
        : MetadataContentType.ORGANISATION,
    )

  useEffect(() => {
    if (data && !isLoading) {
      setName(data.name)
      setDescription(data.description)
      const _metadataType = metadataTypes.find(
        (m: MetadataType) => m.value === data.type,
      )
      if (_metadataType) {
        setTypeValue(_metadataType)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, isLoading])

  const [typeValue, setTypeValue] = useState<MetadataType>()
  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [metadataFieldSelectList, setMetadataFieldSelectList] = useState<
    SelectContentTypesType[]
  >([])
  const [metadataUpdatedSelectList, setMetadataFieldUpdatedSelectList] =
    useState<metadataFieldUpdatedSelectListType[]>([])
  const [saveError, setSaveError] = useState<unknown>(null)
  const [orphanedAfterCreate, setOrphanedAfterCreate] = useState(false)

  const generateDataQuery = (
    contentType: number,
    field: number,
    isRequiredFor: boolean,
    id: number,
    isNew = false,
  ) => {
    const query: Query = {
      body: {
        content_type: contentType,
        field: field,
        is_required_for:
          isRequiredFor && metadataContentType
            ? [
                {
                  content_type: metadataContentType.id,
                  object_id: projectId ?? organisationId,
                },
              ]
            : [],
      },
      id: id,
      organisation_id: organisationId,
    }
    if (isNew) {
      const newQuery = { ...query }
      delete newQuery.id
      return newQuery
    }
    return query
  }

  const save = async () => {
    let orphanedField = false
    setSaveError(null)
    setOrphanedAfterCreate(false)
    try {
      if (isEdit) {
        await updateMetadataField({
          body: {
            description,
            name,
            organisation: organisationId,
            type: `${typeValue?.value}`,
            ...(projectId ? { project: projectId } : {}),
          },
          id: Number(id),
        }).unwrap()
        if (metadataFieldSelectList.length) {
          await Promise.all(
            metadataFieldSelectList.map(async (m) => {
              const query = generateDataQuery(
                Number(m.value),
                parseInt(id!),
                !!m?.isRequired,
                0,
                true,
              )
              await createMetadataModelField(query).unwrap()
            }),
          )
        }
        if (metadataUpdatedSelectList.length) {
          await Promise.all(
            metadataUpdatedSelectList?.map(
              async (m: metadataFieldUpdatedSelectListType) => {
                const query = generateDataQuery(
                  m.content_type,
                  m.field,
                  !!m.is_required_for,
                  m.id,
                  m.new,
                )
                if (!m.removed && !m.new) {
                  await updateMetadataModelField({
                    ...query,
                    id: m.id,
                  }).unwrap()
                } else if (m.removed) {
                  await deleteMetadataModelField({
                    id: m.id,
                    organisation_id: organisationId,
                  }).unwrap()
                } else if (m.new) {
                  const newQuery = { ...query }
                  delete newQuery.id
                  await createMetadataModelField(newQuery).unwrap()
                }
              },
            ),
          )
        }
      } else {
        const res = await createMetadataField({
          body: {
            description,
            name,
            organisation: organisationId,
            type: `${typeValue?.value}`,
            ...(projectId ? { project: projectId } : {}),
          },
        }).unwrap()
        if (res?.id) {
          orphanedField = true
          await Promise.all(
            metadataFieldSelectList.map(async (m) => {
              const query = generateDataQuery(
                Number(m.value),
                res.id,
                !!m?.isRequired,
                0,
                true,
              )
              await createMetadataModelField(query).unwrap()
            }),
          )
          orphanedField = false
        }
      }
      dispatch(metadataService.util.invalidateTags([{ type: 'Metadata' }]))
      onComplete?.()
      closeModal()
    } catch (e) {
      setSaveError(e)
      setOrphanedAfterCreate(orphanedField)
    }
  }

  return (
    <div className='create-feature-tab px-3'>
      <InputGroup
        title='Name'
        className='mb-4 mt-2'
        inputProps={{
          className: 'full-width',
          name: 'Name',
        }}
        value={name}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
          setName(Utils.safeParseEventValue(event))
        }}
        type='text'
        id='metadata-name'
        placeholder='e.g. JIRA Ticket Number'
      />
      <InputGroup
        value={description}
        data-test='metadata-desc'
        className='mb-4'
        inputProps={{
          className: 'full-width',
          name: 'metadata-desc',
        }}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
          setDescription(Utils.safeParseEventValue(event))
        }}
        type='text'
        title={'Description'}
        placeholder={"e.g. 'The JIRA Ticket Number associated with this flag'"}
      />
      <InputGroup
        title={'Type'}
        component={
          <Select
            value={typeValue}
            placeholder='Select a field type'
            options={metadataTypes}
            onChange={(m: MetadataType) => {
              setTypeValue(m)
            }}
            className='mb-4 react-select'
          />
        }
      />
      <SupportedContentTypesSelect
        organisationId={organisationId}
        isEdit={isEdit}
        getMetadataContentTypes={(m: SelectContentTypesType[]) => {
          if (isEdit) {
            const newMetadataFieldArray: metadataFieldUpdatedSelectListType[] =
              []
            if (!metadataModelFieldList?.length) {
              setMetadataFieldSelectList(m)
            } else {
              metadataModelFieldList?.forEach((item1) => {
                const match = m.find(
                  (item2) => item2.value === item1.content_type.toString(),
                )

                if (match) {
                  const isRequiredLength = !!item1.is_required_for.length
                  const isRequired = match.isRequired
                  if (isRequiredLength !== isRequired) {
                    newMetadataFieldArray.push({
                      ...item1,
                      field: parseInt(id!),
                      is_required_for: isRequired,
                    })
                  }
                } else {
                  newMetadataFieldArray.push({
                    ...item1,
                    field: parseInt(id!),
                    new: false,
                    removed: true,
                  })
                }
                m.forEach((item) => {
                  const match = metadataModelFieldList.find(
                    (item2) => item2.content_type.toString() === item.value,
                  )
                  if (!match) {
                    newMetadataFieldArray.push({
                      ...item1,
                      content_type: item.value,
                      field: parseInt(id!),
                      is_required_for: m?.isRequired,
                      new: true,
                      removed: false,
                    })
                  }
                })
              })
              setMetadataFieldUpdatedSelectList(newMetadataFieldArray)
            }
          } else {
            setMetadataFieldSelectList(m)
          }
        }}
        metadataModelFieldList={metadataModelFieldList!}
      />
      {orphanedAfterCreate ? (
        <ErrorMessage error='The custom field was created but could not be bound to the selected entities. Ask an organisation administrator to finish the setup or remove the orphaned field.' />
      ) : (
        (saveError || errorCreating) && (
          <ErrorMessage error={saveError || errorCreating} />
        )
      )}
      <Button
        disabled={!name || !typeValue || !metadataFieldSelectList}
        onClick={save}
        className='float-end'
      >
        {isEdit ? 'Update Custom Field' : 'Create Custom Field'}
      </Button>
    </div>
  )
}

export default CreateMetadataField
