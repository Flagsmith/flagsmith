import React, { FC, useState } from 'react'
import Utils from 'common/utils/utils'
import Button from 'components/base/forms/Button'
import CenteredModal from 'components/base/CenteredModal'
import ConfirmRemoveFeature from 'components/modals/ConfirmRemoveFeature'
import Icon from 'components/icons/Icon'
import {
  FeatureState,
  IdentityFeatureState,
  ProjectFlag,
} from 'common/types/responses'
import { useHasPermission } from 'common/providers/Permission'
import Constants from 'common/constants'
import { useIdentityOverrideActions } from './useIdentityOverrideActions'

type FeatureOverrideCTAType = {
  level: 'identity' | 'segment'
  hasUserOverride: boolean
  projectFlag: ProjectFlag
  environmentId: string
  identity?: string
  identifier?: string
  environmentFeatureState: FeatureState
  overrideFeatureState?: FeatureState | IdentityFeatureState | null
}

const FeatureOverrideCTA: FC<FeatureOverrideCTAType> = ({
  environmentId,
  hasUserOverride,
  identifier,
  identity,
  level,
  overrideFeatureState,
  projectFlag,
}) => {
  const { reset } = useIdentityOverrideActions(environmentId)
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false)
  const closeResetConfirm = () => setIsResetConfirmOpen(false)
  const { permission } = Utils.getOverridePermission(level)
  const { permission: hasPermission } = useHasPermission({
    id: environmentId,
    level: 'environment',
    permission,
  })
  if (!identity || !identifier || !projectFlag) return null
  switch (level) {
    case 'identity': {
      if (!hasUserOverride) {
        return null
      }
      return (
        <>
          {Utils.renderWithPermission(
            hasPermission,
            Constants.environmentPermissions(permission),
            <Button
              theme='text'
              size='xSmall'
              disabled={!hasPermission}
              onClick={() => setIsResetConfirmOpen(true)}
            >
              <Icon name='refresh' fill='#6837FC' width={16} /> Reset
            </Button>,
          )}
          <CenteredModal
            size='small'
            bodyClassName='p-0'
            title='Reset User Feature'
            isOpen={isResetConfirmOpen}
            onClose={closeResetConfirm}
          >
            <ConfirmRemoveFeature
              identity={identifier}
              projectFlag={projectFlag}
              onClose={closeResetConfirm}
              cb={() => reset(identity, overrideFeatureState)}
            />
          </CenteredModal>
        </>
      )
    }
    default:
      return null
  }
}

export default FeatureOverrideCTA
