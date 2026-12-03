import Loader from 'components/Loader'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import { toast } from 'project/toast'
import React, { FC, useEffect, useRef, useState } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import EnvironmentSelect from 'components/EnvironmentSelect'
import FieldLabel from 'components/base/forms/FieldLabel'
import Tooltip from 'components/Tooltip'
import { IonIcon } from '@ionic/react'
import { informationCircle } from 'ionicons/icons'
import TagFilter from 'components/tags/TagFilter'
import PanelSearch from 'components/PanelSearch'
import FeatureRow from 'components/feature-summary/FeatureRow'
import { ProjectFlag, TagStrategy } from 'common/types/responses'
import {
  getCurrentEnvironment,
  getCurrentEnvironments,
} from 'common/hooks/useCurrentProject'
import Button from 'components/base/forms/Button'
import {
  useCreateFeatureExportMutation,
  useGetFeatureExportsQuery,
} from 'common/services/useFeatureExport'
import InfoMessage from 'components/InfoMessage'
import FeatureExportItem from './FeatureExportItem'
import { useGetFeatureListQuery } from 'common/services/useProjectFlag'
import { useProjectEnvironments } from 'common/hooks/useProjectEnvironments'

type FeatureExportType = {
  projectId: string
}

const FeatureExport: FC<FeatureExportType> = ({ projectId }) => {
  const numericProjectId = parseInt(projectId)
  const [environment, setEnvironment] = useState<string>(
    getCurrentEnvironments()?.[0]?.api_key ?? '',
  )
  const [tags, setTags] = useState<(number | string)[]>([])
  const [search, setSearch] = useState<string>()
  const [page, setPage] = useState(1)
  const [tagStrategy] = useState<TagStrategy>(TagStrategy.UNION)

  const {
    environments,
    getEnvironmentIdFromKey,
    isLoading: isLoadingEnvs,
  } = useProjectEnvironments(numericProjectId)

  const environmentId = environment
    ? getEnvironmentIdFromKey(environment)
    : undefined

  const { data: featureListData, isFetching: isLoadingFeatures } =
    useGetFeatureListQuery(
      environmentId
        ? {
            environmentId: String(environmentId),
            page,
            projectId: numericProjectId,
            search: search || undefined,
            sort_direction: 'ASC',
            sort_field: 'name',
            tag_strategy: tagStrategy,
            tags: tags?.length ? tags.join(',') : undefined,
          }
        : skipToken,
    )

  const projectFlags = featureListData?.results
  const environmentFlags = featureListData?.environmentStates
  const paging = featureListData?.pagination

  const [createFeatureExport, { isLoading: isCreating, isSuccess }] =
    useCreateFeatureExportMutation({})

  const { data: exports, refetch } = useGetFeatureExportsQuery({
    projectId: numericProjectId,
  })
  const onSubmit = () => {
    const env = getCurrentEnvironment(environment)
    if (!env) return
    createFeatureExport({
      environment_id: env.id,
      tag_ids: tags.filter((tag): tag is number => typeof tag === 'number'),
    }).then((res) => {
      if (res?.data) {
        toast('Your export is processing')
      } else {
        toast('Failed to export features')
      }
    })
  }
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    if (
      exports?.results.find(
        (featureExport) => featureExport.status === 'PROCESSING',
      )
    ) {
      timerRef.current = setTimeout(() => {
        refetch()
      }, 200)
    }
  }, [exports, refetch])
  return (
    <div className='mt-4'>
      <InfoMessage>
        This will export the project's features using the default values from a
        given environment.
      </InfoMessage>
      <div className='mb-2'>
        <FieldLabel
          htmlFor='export-environment'
          tooltip='Select the environment to use for the export.'
        >
          Environment
        </FieldLabel>
      </div>
      <div className='row'>
        <div className='my-2 col-6 col-lg-4'>
          <EnvironmentSelect
            inputId='export-environment'
            projectId={numericProjectId}
            onChange={setEnvironment}
            value={environment}
          />
        </div>
      </div>
      <div className='my-2'>
        <Tooltip
          title={
            <>
              <strong>Filter Exported Features</strong>{' '}
              <IonIcon icon={informationCircle} />
            </>
          }
        >
          {
            'When tags are selected the export will contain all features that have at least one of the specified tags.'
          }
        </Tooltip>
      </div>
      <TagFilter
        tagStrategy={tagStrategy}
        showClearAll={!!tags?.length}
        onClearAll={() => setTags([])}
        projectId={`${projectId}`}
        value={tags}
        onChange={setTags}
      />
      {(() => {
        if (isLoadingEnvs || (isLoadingFeatures && !projectFlags)) {
          return (
            <div className='text-center'>
              <Loader />
            </div>
          )
        }
        return (
          <>
            <div className='mt-4 mb-2'>
              <strong>Features</strong>{' '}
            </div>
            <PanelSearch
              className='no-pad'
              id='features-list'
              renderSearchWithNoResults
              search={search}
              items={projectFlags}
              onChange={setSearch}
              isLoading={isLoadingFeatures}
              paging={paging}
              nextPage={() => setPage(page + 1)}
              renderRow={(projectFlag: ProjectFlag, i: number) => (
                <FeatureRow
                  readOnly
                  hideRemove
                  hideAudit
                  environmentFlags={environmentFlags}
                  environmentId={environment}
                  projectId={numericProjectId}
                  index={i}
                  projectFlag={projectFlag}
                />
              )}
              prevPage={() => setPage(page - 1)}
              goToPage={setPage}
            />
            <div className='mt-4 text-right'>
              <Button
                disabled={isLoadingFeatures || !environment}
                onClick={onSubmit}
              >
                Export Features
              </Button>
            </div>
          </>
        )
      })()}

      {isCreating || !exports ? (
        <div className={'text-center'}>
          <Loader />
        </div>
      ) : (
        <PanelSearch
          noResultsText={(search) => (
            <Flex className='text-center'>No exports have been created</Flex>
          )}
          id='org-members-list'
          title='Exports'
          className='mt-4 no-pad overflow-visible'
          items={exports?.results}
          header={
            <Row className='table-header'>
              <Flex className='table-column px-3'>Export</Flex>
            </Row>
          }
          renderRow={(data) => (
            <FeatureExportItem data={data} environments={environments} />
          )}
        />
      )}
    </div>
  )
}

export default FeatureExport
