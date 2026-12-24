import React, { FC } from 'react'
import Radio from 'components/base/forms/Radio'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import { BodyText } from 'components/base/typography'
import FeatureRow from 'components/feature-summary/FeatureRow'
import FeatureRowSkeleton from 'components/feature-summary/FeatureRowSkeleton'
import { useToggleFeatureWithToast } from 'components/pages/features/hooks/useToggleFeatureWithToast'
import { useHasPermission } from 'common/providers/Permission'
import { getStore } from 'common/store'
import { useGetEnvironmentFeatureStateQuery } from 'common/services/useFeatureState'
import { removeProjectFlag } from 'common/services/useProjectFlag'
import { Environment, ProjectFlag } from 'common/types/responses'
import Utils from 'common/utils/utils'
import { compareFeatureStates } from './compareFeatureStates'

type CompareFeatureEnvironmentRowProps = {
  compareTo: Environment
  environment: Environment
  index: number
  onCloseEditModal: () => void
  onCompare: () => void
  projectFlag: ProjectFlag
  projectId: number
}

const CompareFeatureEnvironmentRow: FC<CompareFeatureEnvironmentRowProps> = ({
  compareTo,
  environment,
  index,
  onCloseEditModal,
  onCompare,
  projectFlag,
  projectId,
}) => {
  const featureState = useGetEnvironmentFeatureStateQuery({
    environmentId: environment.api_key,
    feature: projectFlag.id,
  })
  // Same request as the compared environment's own row, served from the cache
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
  const { sameEnabled, sameValue } = compareFeatureStates(
    featureState.data,
    compareState.data,
  )

  const renderValue = () => {
    if (featureState.isError) {
      return (
        <Flex className='table-column'>
          <BodyText size='sm' className='text-danger'>
            Couldn't load this environment's value.
          </BodyText>
        </Flex>
      )
    }
    if (featureState.data === undefined) {
      return (
        <Flex>
          <FeatureRowSkeleton />
        </Flex>
      )
    }
    if (featureState.data === null) {
      return (
        <Flex className='table-column'>
          <BodyText size='sm' muted>
            No value in this environment.
          </BodyText>
        </Flex>
      )
    }
    return (
      <FeatureRow
        fadeEnabled={sameEnabled}
        fadeValue={sameValue}
        condensed
        environmentFlags={{ [projectFlag.id]: featureState.data }}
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
        <Radio
          name='compare-environment'
          value={environment.api_key}
          checked={environment.api_key === compareTo.api_key}
          onChange={onCompare}
        >
          <BodyText inline weight='semibold'>
            {environment.name}
          </BodyText>
        </Radio>
      </Flex>
      {renderValue()}
    </Row>
  )
}

export default CompareFeatureEnvironmentRow
