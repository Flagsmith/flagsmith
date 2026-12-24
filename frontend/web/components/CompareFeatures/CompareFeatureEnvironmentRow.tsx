import React, { FC } from 'react'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import FeatureRow from 'components/feature-summary/FeatureRow'
import FeatureRowSkeleton from 'components/feature-summary/FeatureRowSkeleton'
import { useHasPermission } from 'common/providers/Permission'
import { getStore } from 'common/store'
import { useGetEnvironmentFeatureStateQuery } from 'common/services/useFeatureState'
import { removeProjectFlag } from 'common/services/useProjectFlag'
import { Environment, ProjectFlag } from 'common/types/responses'
import { hasMultivariateChange } from 'common/utils/compareMultivariate'
import Utils from 'common/utils/utils'
import { useToggleFeatureWithToast } from 'components/pages/features/hooks/useToggleFeatureWithToast'

type CompareFeatureEnvironmentRowProps = {
  compareTo: Environment
  environment: Environment
  index: number
  isSelected: boolean
  onCloseEditModal: () => void
  onSelect: () => void
  projectFlag: ProjectFlag
  projectId: number
}

const CompareFeatureEnvironmentRow: FC<CompareFeatureEnvironmentRowProps> = ({
  compareTo,
  environment,
  index,
  isSelected,
  onCloseEditModal,
  onSelect,
  projectFlag,
  projectId,
}) => {
  const featureState = useGetEnvironmentFeatureStateQuery({
    environmentId: environment.api_key,
    feature: projectFlag.id,
  })
  const compareState = useGetEnvironmentFeatureStateQuery({
    environmentId: compareTo.api_key,
    feature: projectFlag.id,
  })
  const { permission } = useHasPermission({
    id: environment.api_key,
    level: 'environment',
    permission: Utils.getManageFeaturePermission(
      Utils.changeRequestsEnabled(environment.minimum_change_request_approvals),
    ),
    tags: projectFlag.tags,
  })
  const [toggleFeature] = useToggleFeatureWithToast()

  const flagA = featureState.data
  const flagB = compareState.data
  const fadeEnabled = !!flagA && !!flagB && flagA.enabled === flagB.enabled
  const fadeValue =
    !!flagA &&
    !!flagB &&
    flagA.feature_state_value === flagB.feature_state_value &&
    !hasMultivariateChange(flagA, flagB)

  const renderValue = () => {
    if (featureState.isError) {
      return (
        <Flex className='table-column text-danger'>
          Couldn't load this environment's value.
        </Flex>
      )
    }
    if (!flagA) {
      return (
        <Flex>
          <FeatureRowSkeleton />
        </Flex>
      )
    }
    return (
      <FeatureRow
        fadeEnabled={fadeEnabled}
        fadeValue={fadeValue}
        condensed
        environmentFlags={{ [projectFlag.id]: flagA }}
        permission={permission}
        environmentId={environment.api_key}
        projectId={projectId}
        index={index}
        toggleFlag={(flag, environmentFlag, onError) =>
          toggleFeature(flag, environmentFlag, environment, { onError })
        }
        removeFlag={(flag) =>
          removeProjectFlag(getStore(), {
            flag_id: flag.id,
            project_id: projectId,
          })
        }
        projectFlag={projectFlag}
        onCloseEditModal={onCloseEditModal}
      />
    )
  }

  return (
    <Row className='list-item clickable'>
      <Flex className='flex-row table-column px-3'>
        <div
          onMouseDown={(e) => {
            e.stopPropagation()
            onSelect()
          }}
          className={`btn-radio mr-2 ${isSelected ? 'btn-radio-on' : ''}`}
        />
        <div className='font-weight-medium'>{environment.name}</div>
      </Flex>
      {renderValue()}
    </Row>
  )
}

export default CompareFeatureEnvironmentRow
