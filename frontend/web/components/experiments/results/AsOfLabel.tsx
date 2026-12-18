import { FC } from 'react'
import moment from 'moment'

const AsOfLabel: FC<{ asOf: string | null }> = ({ asOf }) => (
  <span className='text-muted fs-caption'>
    {asOf ? `As of ${moment.utc(asOf).format('D MMM YYYY, HH:mm')} UTC` : ''}
  </span>
)

export default AsOfLabel
