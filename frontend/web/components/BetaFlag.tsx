import React, { FC } from 'react'
import ConfigProvider from 'common/providers/ConfigProvider'
import Utils from 'common/utils/utils'
import { IonIcon } from '@ionic/react'
import { rocket } from 'ionicons/icons'
type BetaFlagType = {
  children: React.ReactNode
  flagName?: string
  title?: string
}

const BetaFlag: FC<BetaFlagType> = ({ children, flagName, title = 'Beta' }) => {
  const remoteConfig = flagName
    ? Utils.getFlagsmithJSONValue(flagName, undefined)
    : {}
  const show = flagName
    ? typeof remoteConfig === 'object' &&
      remoteConfig !== null &&
      'beta' in remoteConfig &&
      !!remoteConfig.beta
    : true
  return (
    <div className='d-flex justify-content-center align-items-center gap-2'>
      {children}
      {show && (
        <div>
          <a className='chip cursor-pointer chip--xs d-flex align-items-center fw-semibold text-white bg-primary900'>
            {<IonIcon className='me-1' icon={rocket} />}
            {title}
          </a>
        </div>
      )}
    </div>
  )
}

export default ConfigProvider(BetaFlag)
