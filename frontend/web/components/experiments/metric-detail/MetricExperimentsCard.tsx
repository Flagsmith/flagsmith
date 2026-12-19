import { FC, useState } from 'react'
import moment from 'moment'
import { MetricExperiment } from 'common/types/responses'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import Paging from 'components/Paging'
import StatusBadge from 'components/experiments/StatusBadge'
import Icon from 'components/icons/Icon'
import { getMetricUsageLabel } from 'components/experiments/CreateMetricForm/utils'
import MetricDetailCard from './MetricDetailCard'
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

  const getExperimentUrl = (experiment: MetricExperiment) =>
    `${experimentsPath}/${experiment.id}`

  return (
    <MetricDetailCard
      summary={getMetricUsageLabel(experiments.length)}
      title='Used in'
    >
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
              onClick={() =>
                window.open(getExperimentUrl(experiment), '_blank', 'noopener')
              }
            >
              <TableCell className='font-weight-medium'>
                <a
                  className='d-inline-flex align-items-center gap-1 text-default'
                  href={getExperimentUrl(experiment)}
                  target='_blank'
                  rel='noopener noreferrer'
                  onClick={(e) => e.stopPropagation()}
                >
                  {experiment.name}
                  <Icon
                    name='open-external-link'
                    width={12}
                    role='img'
                    aria-label='opens in a new tab'
                  />
                </a>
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
    </MetricDetailCard>
  )
}

export default MetricExperimentsCard
