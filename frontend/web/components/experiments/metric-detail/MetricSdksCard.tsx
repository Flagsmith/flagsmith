import { FC } from 'react'
import ContentCard from 'components/base/grid/ContentCard'
import ValueBar from 'components/shared/ValueBar'
import { colorSurfaceAction } from 'common/theme/tokens'
import { MetricStatsSdk } from 'common/types/responses'
import { formatSharePct, getSdkShares } from './derive'

type MetricSdksCardProps = {
  sdks: MetricStatsSdk[]
  totalEvents: number
}

const MetricSdksCard: FC<MetricSdksCardProps> = ({ sdks, totalEvents }) => (
  <ContentCard title='Top SDKs'>
    {sdks.length ? (
      <div className='d-flex flex-column gap-3'>
        {getSdkShares(sdks, totalEvents).map((sdk) => (
          <div key={sdk.key}>
            <div className='d-flex justify-content-between gap-2 fs-caption mb-1'>
              <span className='text-default text-truncate'>{sdk.label}</span>
              <span className='text-secondary'>
                {formatSharePct(sdk.share)}
              </span>
            </div>
            <ValueBar colour={colorSurfaceAction} percent={sdk.share * 100} />
          </div>
        ))}
      </div>
    ) : (
      <div className='text-muted fs-caption'>No SDK data.</div>
    )}
  </ContentCard>
)

export default MetricSdksCard
