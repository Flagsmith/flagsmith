import React, { FC } from 'react'
import range from 'lodash/range'
import cn from 'classnames'
import BareButton from 'components/base/forms/BareButton'
import Row from 'components/base/grid/Row'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import './Paging.scss'

export type PagingInfo = {
  count?: number
  currentPage?: number
  // A next page link, or just whether there is one
  next?: string | boolean | null
  page?: number
  pageSize?: number
  previous?: string | boolean | null
}

type PagingProps = {
  className?: string
  goToPage?: (page: number) => void
  isLoading?: boolean
  nextPage?: () => void
  paging: PagingInfo
  prevPage?: () => void
}

const SPACE_BETWEEN = 2
const pageClassName =
  'page fs-small mx-1 d-flex justify-content-center align-items-center'

const Paging: FC<PagingProps> = ({
  className,
  goToPage,
  isLoading,
  nextPage,
  paging,
  prevPage,
}) => {
  // Missing numbers stay NaN, as they did in JS, which leaves the page range
  // empty for lists that only know their page
  const count = paging.count ?? NaN
  const pageSize = paging.pageSize ?? NaN
  const currentIndex = (paging.currentPage ?? NaN) - 1
  const lastPage = Math.ceil(count / pageSize)
  const from = Math.max(0, currentIndex + 1 - SPACE_BETWEEN)
  const to = Math.min(
    lastPage,
    (currentIndex || currentIndex + 1) + SPACE_BETWEEN,
  )
  const pageRange = range(from, to)
  const noPages = pageRange.length < 1
  if (noPages && !(paging.next || paging.previous)) {
    return null
  }

  const pageButton = (page: number, active: boolean) => (
    <BareButton
      key={page}
      aria-current={active ? 'page' : undefined}
      aria-label={`Page ${page}`}
      className={cn(pageClassName, { active })}
      onClick={paging.currentPage === page ? undefined : () => goToPage?.(page)}
    >
      {page}
    </BareButton>
  )

  return (
    <Row
      className={cn(
        'paging justify-content-end table-column py-2',
        { 'opacity-50': isLoading },
        className,
      )}
    >
      {!!paging.count && (
        <BodyText inline muted size='sm'>
          {currentIndex * pageSize + 1}-
          {Math.min((currentIndex + 1) * pageSize, count)} of {count}
        </BodyText>
      )}
      <IconButton
        aria-label='Previous page'
        className='mx-1'
        disabled={isLoading || !paging.previous}
        onClick={() => prevPage?.()}
        size='medium'
        variant='ghost'
      >
        <Icon name='chevron-left' width={20} />
      </IconButton>
      {paging.currentPage ? (
        <Row>
          {!pageRange.includes(0) && !noPages && (
            <>
              {pageButton(1, currentIndex === 1)}
              {!pageRange.includes(1) && (
                <div aria-hidden className={pageClassName}>
                  ...
                </div>
              )}
            </>
          )}
          {!noPages &&
            pageRange.map((index) =>
              pageButton(index + 1, currentIndex === index),
            )}
          {!noPages &&
            !pageRange.includes(lastPage - 1) &&
            !pageRange.includes(lastPage - 2) && (
              <div aria-hidden className={pageClassName}>
                ...
              </div>
            )}
          {!noPages &&
            !pageRange.includes(lastPage - 1) &&
            pageButton(lastPage, currentIndex === lastPage)}
        </Row>
      ) : (
        !!paging.page && (
          <BodyText inline>
            Page {paging.page}
            {paging.pageSize && paging.count
              ? ` of ${Math.ceil(paging.count / paging.pageSize)}`
              : ''}
          </BodyText>
        )
      )}
      <IconButton
        aria-label='Next page'
        className='mx-1'
        disabled={isLoading || !paging.next}
        onClick={() => nextPage?.()}
        size='medium'
        variant='ghost'
      >
        <Icon name='chevron-right' width={20} />
      </IconButton>
    </Row>
  )
}

export default Paging
