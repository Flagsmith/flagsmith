import { FC, KeyboardEvent, useState } from 'react'
import moment from 'moment'
import { MetricExperiment } from 'common/types/responses'
import ContentCard from 'components/base/grid/ContentCard'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import Paging from 'components/Paging'
import StatusBadge from 'components/experiments/StatusBadge'
import { getPageItems } from './derive'

const PAGE_SIZE = 5

type MetricExperimentsCardProps = {
  experiments: MetricExperiment[]
  experimentsPath: string
}

const MetricExperimentsCard: FC<MetricExperimentsCardProps> = ({
  experiments,
  experimentsPath,
}) => {
  const [page, setPage] = useState(1)
  const pageCount = Math.ceil(experiments.length / PAGE_SIZE)

  const openExperiment = (experiment: MetricExperiment) =>
    window.open(`${experimentsPath}/${experiment.id}`, '_blank', 'noopener')

  const handleRowKeyDown =
    (experiment: MetricExperiment) =>
    (e: KeyboardEvent<HTMLTableRowElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        openExperiment(experiment)
      }
    }

  return (
    <ContentCard title='Used in'>
      <Table variant='ghost' highlightRowOnHover>
        <TableHeader>
          <TableRow>
            <TableColumnHeader>Experiment</TableColumnHeader>
            <TableColumnHeader>Feature</TableColumnHeader>
            <TableColumnHeader>Status</TableColumnHeader>
            <TableColumnHeader>Started</TableColumnHeader>
          </TableRow>
        </TableHeader>
        <TableBody>
          {getPageItems(experiments, page, PAGE_SIZE).map((experiment) => (
            <TableRow
              key={experiment.id}
              className='cursor-pointer'
              onClick={() => openExperiment(experiment)}
              onKeyDown={handleRowKeyDown(experiment)}
              role='link'
              tabIndex={0}
              aria-label={`Open experiment ${experiment.name} in a new tab`}
            >
              <TableCell className='font-weight-medium'>
                {experiment.name}
              </TableCell>
              <TableCell>
                <code>{experiment.feature_name}</code>
              </TableCell>
              <TableCell>
                <StatusBadge status={experiment.status} />
              </TableCell>
              <TableCell className='text-secondary'>
                {experiment.started_at
                  ? moment(experiment.started_at).format('D MMM YYYY')
                  : '—'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pageCount > 1 && (
        <Paging
          className='border-top-0'
          paging={{
            count: experiments.length,
            currentPage: page,
            next: page < pageCount,
            pageSize: PAGE_SIZE,
            previous: page > 1,
          }}
          nextPage={() => setPage(page + 1)}
          prevPage={() => setPage(page - 1)}
          goToPage={(p: number) => setPage(p)}
        />
      )}
    </ContentCard>
  )
}

export default MetricExperimentsCard
