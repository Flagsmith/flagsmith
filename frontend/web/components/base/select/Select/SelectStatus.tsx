import classNames from 'classnames'
import Loader from 'components/Loader'
import { PanelStatus } from './panelStatus'

type SelectStatusProps = {
  status: PanelStatus
  // Read out while searching, so the count changes are announced
  count: number | null
  emptyMessage: string
}

// A live region, so it stays mounted and only its text changes
const SelectStatus = ({ count, emptyMessage, status }: SelectStatusProps) => {
  const messages: Record<PanelStatus, string> = {
    empty: emptyMessage,
    loading: 'Loading…',
    'no-match': 'No results',
    options: count === null ? '' : `${count} results`,
  }
  return (
    <p
      role='status'
      className={classNames(
        'd-flex align-items-center gap-2 px-3 py-2 mb-0 text-secondary',
        { 'visually-hidden': status === 'options' },
      )}
    >
      {status === 'loading' && <Loader width='16px' height='16px' />}
      {messages[status]}
    </p>
  )
}

export default SelectStatus
