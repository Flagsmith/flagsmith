import { FC } from 'react'
import cn from 'classnames'
import { EffectiveDependencyStatus, statusLabel } from './dependencyExplorerUtils'
import { statusColour } from './graphTheme'

const DependencyExplorerEffectiveStatus: FC<{
  status: EffectiveDependencyStatus
  className?: string
}> = ({ className, status }) => (
  <span
    className={cn(
      'dependency-explorer-effective-status d-inline-flex align-items-center gap-2',
      className,
    )}
  >
    <span
      className='rounded-circle d-inline-block flex-shrink-0'
      style={{
        backgroundColor:
          status === 'unknown' ? 'transparent' : statusColour[status],
        border:
          status === 'unknown'
            ? `1px solid ${statusColour.unknown}`
            : 'none',
        height: 8,
        width: 8,
      }}
      aria-hidden
    />
    <span className='dependency-explorer-effective-status-label'>
      {statusLabel(status)}
    </span>
  </span>
)

export default DependencyExplorerEffectiveStatus