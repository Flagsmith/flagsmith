import Loader from './Loader'
import PanelSearch from './PanelSearch'
import Flex from './base/grid/Flex'
import Row from './base/grid/Row'
import React, { FC, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { skipToken } from '@reduxjs/toolkit/query'
import Utils from 'common/utils/utils'
import Permission from 'common/providers/Permission'
import { useCurrentEnvironments } from 'common/hooks/useCurrentProject'
import { toggleFlag } from 'common/features/save/actions'
import { useSaveContext } from 'common/hooks/useSaveContext'
import { hasMultivariateChange } from 'common/utils/compareMultivariate'
import {
  useGetProjectFlagQuery,
  useRemoveProjectFlagMutation,
} from 'common/services/useProjectFlag'
import { useGetEnvironmentFeatureStateQuery } from 'common/services/useFeatureState'
import { Environment, FeatureState, ProjectFlag } from 'common/types/responses'
import FlagSelect from './FlagSelect'
import FeatureRow from './feature-summary/FeatureRow'

const featureNameWidth = 300

type CompareRowProps = {
  environment: Environment
  index: number
  isSelected: boolean
  onSelect: () => void
  projectFlag: ProjectFlag
  projectId: number
  // The selected environment's state, to fade what matches it.
  compareTo: FeatureState | null | undefined
}

const CompareRow: FC<CompareRowProps> = ({
  compareTo,
  environment,
  index,
  isSelected,
  onSelect,
  projectFlag,
  projectId,
}) => {
  const history = useHistory()
  const [removeProjectFlag] = useRemoveProjectFlagMutation()
  const saveContext = useSaveContext()
  const { data: state } = useGetEnvironmentFeatureStateQuery({
    environmentId: environment.api_key,
    feature: projectFlag.id,
  })
  if (!state) return null
  const fadeEnabled = state.enabled === compareTo?.enabled
  const fadeValue =
    compareTo?.feature_state_value === state.feature_state_value &&
    !hasMultivariateChange(state, compareTo ?? undefined)
  const changeRequestsEnabled = Utils.changeRequestsEnabled(
    environment.minimum_change_request_approvals,
  )
  return (
    <Permission
      tags={projectFlag.tags}
      level='environment'
      permission={Utils.getManageFeaturePermission(changeRequestsEnabled)}
      id={environment.api_key}
    >
      {({ permission }) => (
        <Row className='list-item clickable'>
          <Flex className=' flex-row table-column px-3'>
            <div
              onMouseDown={(e) => {
                e.stopPropagation()
                onSelect()
              }}
              className={`btn-radio mr-2 ${isSelected ? 'btn-radio-on' : ''}`}
            />
            <div className='font-weight-medium'>{environment.name}</div>
          </Flex>
          <FeatureRow
            fadeEnabled={fadeEnabled}
            fadeValue={fadeValue}
            condensed
            environmentFlags={{ [projectFlag.id]: state }}
            permission={permission}
            environmentId={environment.api_key}
            projectId={projectId}
            index={index}
            toggleFlag={(flag, environmentFlag) => {
              if (environmentFlag) {
                toggleFlag(
                  saveContext,
                  projectId,
                  environment.api_key,
                  flag,
                  environmentFlag,
                )
              }
            }}
            removeFlag={(flag) => {
              removeProjectFlag({ flag_id: flag.id, project_id: projectId })
            }}
            projectFlag={projectFlag}
            onCloseEditModal={() => {
              history.replace({
                pathname: history.location.pathname,
                search: '?tab=feature-values',
              })
            }}
          />
        </Row>
      )}
    </Permission>
  )
}

type CompareFeaturesProps = {
  projectId: number
}

// Compares one feature's state across all of the project's environments.
const CompareFeatures: FC<CompareFeaturesProps> = ({ projectId }) => {
  const [flagId, setFlagId] = useState<number>()
  const [selectedIndex, setSelectedIndex] = useState(0)
  const environments = useCurrentEnvironments() ?? []
  const { data: projectFlag, isLoading } = useGetProjectFlagQuery(
    flagId ? { id: flagId, project: projectId } : skipToken,
  )
  const selected = environments[selectedIndex]
  const { data: compareTo } = useGetEnvironmentFeatureStateQuery(
    flagId && selected
      ? { environmentId: selected.api_key, feature: flagId }
      : skipToken,
  )

  return (
    <div>
      <div className='col-md-8'>
        <h5 className='mb-1'>Compare Feature Values</h5>
        <p className='fs-small mb-4 lh-sm'>
          Compare a feature's value across all of your environments. Select an
          environment to compare against others.
        </p>
      </div>
      <Row>
        <div style={{ width: featureNameWidth }}>
          <FlagSelect
            placeholder='Select a Feature...'
            projectId={projectId}
            onChange={(id) => setFlagId(id)}
            value={flagId}
          />
        </div>
      </Row>
      {!!flagId &&
        (isLoading || !projectFlag ? (
          <div className='text-center'>
            <Loader />
          </div>
        ) : (
          <PanelSearch
            className='mt-4 no-pad'
            title=' Feature Values'
            header={
              <Row className='table-header'>
                <Flex className='table-column px-3'>Environment</Flex>
                <Flex className='flex-row'>
                  <div className='table-column' style={{ width: '120px' }} />
                  <Flex className='table-column'>Value</Flex>
                </Flex>
              </Row>
            }
            items={environments}
            renderRow={(environment: Environment, i: number) => (
              <CompareRow
                key={environment.id}
                environment={environment}
                index={i}
                isSelected={selectedIndex === i}
                onSelect={() => setSelectedIndex(i)}
                projectFlag={projectFlag}
                projectId={projectId}
                compareTo={compareTo}
              />
            )}
          />
        ))}
    </div>
  )
}

export default CompareFeatures
