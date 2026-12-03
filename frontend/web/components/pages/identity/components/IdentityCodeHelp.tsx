import FormGroup from 'components/base/grid/FormGroup'
import React, { FC } from 'react'
import CodeHelp from 'components/CodeHelp'
import Constants from 'common/constants'
import TryIt from 'components/TryIt'

type IdentityCodeHelpProps = {
  environmentId: string
  identityName: string
  totalFeatures: number
}

export const IdentityCodeHelp: FC<IdentityCodeHelpProps> = ({
  environmentId,
  identityName,
  totalFeatures,
}) => (
  <>
    <FormGroup>
      <CodeHelp
        title='Managing user traits and segments'
        snippets={Constants.codeHelp.USER_TRAITS(environmentId, identityName)}
      />
    </FormGroup>
    <FormGroup>
      <TryIt
        title='Check to see what features and traits are coming back for this user'
        environmentId={environmentId}
        userId={identityName}
        totalFeatures={totalFeatures}
      />
    </FormGroup>
  </>
)
