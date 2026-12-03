import Loader from './Loader'
import React, { useCallback, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import ConfigProvider from 'common/providers/ConfigProvider'
import { getCurrentEnvironment } from 'common/hooks/useCurrentProject'
import ReactMarkdown from 'react-markdown'
import Icon from './icons/Icon'
import Utils from 'common/utils/utils'
import { Environment, FeatureImport, Res } from 'common/types/responses'
import { useGetFeatureImportsQuery } from 'common/services/useFeatureImport'
import Constants from 'common/constants'
import { invalidateFeatureLists } from 'common/features/save/shared'
import { useSaveContext } from 'common/hooks/useSaveContext'

interface ButterBarProps {
  billingStatus?: string
  projectId: string
}

const ButterBar: React.FC<ButterBarProps> = ({ billingStatus, projectId }) => {
  const saveContext = useSaveContext()
  const matches = document.location.href.match(/\/environment\/([^/]*)/)
  const environment = matches && matches[1]
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const { data: featureImports, refetch } = useGetFeatureImportsQuery(
    {
      projectId: Number(projectId),
    },
    { skip: !projectId },
  )
  const processingRef = useRef(false)

  const checkProcessing = useCallback(
    (processing: FeatureImport | undefined) => {
      if (processing) {
        if (timerRef.current) {
          clearTimeout(timerRef.current)
        }
        timerRef.current = setTimeout(() => {
          refetch().then((res) => {
            const data = res?.data as Res['featureImports']
            checkProcessing(
              data?.results?.find(
                (featureImport) => featureImport.status === 'PROCESSING',
              ),
            )
          })
        }, 2000)
      }

      if (!processing && processingRef.current && environment) {
        invalidateFeatureLists(saveContext)
      }
    },
    [environment, refetch, saveContext],
  )
  const processingImport = useMemo(() => {
    const processing = featureImports?.results?.find(
      (featureImport) => featureImport.status === 'PROCESSING',
    )
    checkProcessing(processing)
    return processing
  }, [checkProcessing, featureImports])

  if (processingImport) {
    return (
      <div className='butter-bar-stack'>
        <div className='butter-bar font-weight-medium'>
          Project import in progress, this may take several minutes. <Loader />
        </div>
      </div>
    )
  }
  const environmentDetail: Environment | null = environment
    ? getCurrentEnvironment(environment) ?? null
    : null

  return (
    <div className='butter-bar-stack'>
      {environmentDetail?.banner_text && (
        <div
          className='butter-bar font-weight-medium'
          style={{
            backgroundColor: environmentDetail.banner_colour,
            color: Utils.getContrastColour(environmentDetail.banner_colour),
          }}
        >
          {environmentDetail.banner_text}
        </div>
      )}
      <div className='announcement-container'>
        {Utils.getFlagsmithValue('butter_bar') &&
          !Utils.getFlagsmithHasFeature('read_only_mode') &&
          (!billingStatus || billingStatus === 'ACTIVE') && (
            <ReactMarkdown className='butter-bar'>
              {`${Utils.getFlagsmithValue('butter_bar')}`}
            </ReactMarkdown>
          )}
        {Utils.getFlagsmithHasFeature('read_only_mode') && (
          <div className='butter-bar'>
            Your organisation is over its usage limit, please{' '}
            <Link to={Constants.getUpgradeUrl()}>upgrade your plan</Link>.
          </div>
        )}
        {billingStatus === 'DUNNING' && (
          <div className='butter-bar text-white bg-danger'>
            <span className='icon-alert mr-2'>
              <Icon name='warning' fill='#fff' />
            </span>
            There was a problem with your paid subscription. Please check your
            payment method to keep your subscription active.
          </div>
        )}
      </div>
    </div>
  )
}

export default ConfigProvider(ButterBar)
