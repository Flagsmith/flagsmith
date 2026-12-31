import { FC } from 'react'
import Format from 'common/utils/format'
import ValueBar from 'components/shared/ValueBar'
import { colorSurfaceAction } from 'common/theme/tokens'
import { MetricStatsDays, MetricStatsSdk } from 'common/types/responses'
import MetricDetailCard from './MetricDetailCard'
import './metric-detail.scss'
import { formatSharePct, getSdkShares } from './derive'

type MetricSdksCardProps = {
  sdks: MetricStatsSdk[]
  totalEvents: number
  days: MetricStatsDays
}

const MetricSdksCard: FC<MetricSdksCardProps> = ({
  days,
  sdks,
  totalEvents,
}) => (
  <MetricDetailCard summary={`last ${days} days`} title='Top SDKs'>
    {sdks.length ? (
      <div>
        {getSdkShares(sdks, totalEvents).map((sdk, index) => (
          <div
            key={sdk.key}
            className={index ? 'py-2 border-top border-default' : 'pb-2'}
          >
            <div className='d-flex align-items-baseline justify-content-between gap-2 mb-1'>
              <span
                className='metric-detail__sdk-label text-truncate'
                title={sdk.label}
              >
                {sdk.label}
              </span>
              <span className='d-flex align-items-baseline gap-2'>
                <span className='fw-bold'>
                  {Format.shortenNumber(sdk.events)}
                </span>
                <span className='fs-captionSmall text-secondary'>
                  {formatSharePct(sdk.share)}
                </span>
              </span>
            </div>
            <ValueBar colour={colorSurfaceAction} percent={sdk.share * 100} />
          </div>
        ))}
      </div>
    ) : (
      <div className='text-secondary fs-captionSmall'>No SDK data.</div>
    )}
  </MetricDetailCard>
)

export default MetricSdksCard
