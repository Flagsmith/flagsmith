import { FC, ReactNode } from 'react'
import { BodyText } from 'components/base/typography'
import './GradualRollouts.scss'

export type AboutItem = {
  label: string
  value: ReactNode
}

// Label and value pairs for the About panel on the rollout and plan pages
const AboutList: FC<{ items: AboutItem[] }> = ({ items }) => (
  <dl className='m-0'>
    {items.map(({ label, value }) => (
      <div key={label} className='gr-col gap-1 py-2 border-bottom'>
        <BodyText size='xs' muted inline>
          <dt className='fw-normal'>{label}</dt>
        </BodyText>
        <dd className='m-0'>
          {typeof value === 'string' ? (
            <BodyText size='sm'>{value}</BodyText>
          ) : (
            value
          )}
        </dd>
      </div>
    ))}
  </dl>
)

export default AboutList
