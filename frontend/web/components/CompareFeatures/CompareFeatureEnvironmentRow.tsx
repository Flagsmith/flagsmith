import React, { FC } from 'react'
import Radio from 'components/base/forms/Radio'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import { BodyText } from 'components/base/typography'
import FeatureRow from 'components/feature-summary/FeatureRow'
import FeatureRowSkeleton from 'components/feature-summary/FeatureRowSkeleton'
import { getStore } from 'common/store'
import { removeProjectFlag } from 'common/services/useProjectFlag'
import { Environment, ProjectFlag } from 'common/types/responses'
import { useEnvironmentFeatureComparison } from './hooks/useEnvironmentFeatureComparison'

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
  const { canManage, featureState, sameEnabled, sameValue, status, toggle } =
    useEnvironmentFeatureComparison({ compareTo, environment, projectFlag })

  const renderValue = () => {
    switch (status) {
      case 'error':
        return (
          <Flex className='table-column'>
            <BodyText size='sm' className='text-danger'>
              Couldn't load this environment's value.
            </BodyText>
          </Flex>
        )
      case 'loading':
        return (
          <Flex>
            <FeatureRowSkeleton />
          </Flex>
        )
      case 'missing':
        return (
          <Flex className='table-column'>
            <BodyText size='sm' muted>
              No value in this environment.
            </BodyText>
          </Flex>
        )
      default:
        return (
          featureState && (
            <FeatureRow
              fadeEnabled={sameEnabled}
              fadeValue={sameValue}
              condensed
              environmentFlags={{ [projectFlag.id]: featureState }}
              permission={canManage}
              environmentId={environment.api_key}
              projectId={projectId}
              index={index}
              toggleFlag={toggle}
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
        )
    }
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
