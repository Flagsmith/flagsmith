import React, { FC, memo } from 'react'
import map from 'lodash/map'
import range from 'lodash/range'
import cn from 'classnames'
import { chevronBackOutline, chevronForwardOutline } from 'ionicons/icons'
import { IonIcon } from '@ionic/react'
import BareButton from './base/forms/BareButton'
import Button from './base/forms/Button'
import Row from './base/grid/Row'

export type PagingData = {
  count?: number | null
  currentPage?: number
  next?: string | null
  previous?: string | null
  page?: number
  pageSize?: number
}

type PagingProps = {
  className?: string
  goToPage?: (page: number) => void
  isLoading?: boolean
  nextPage?: () => void
  paging: PagingData
  prevPage?: () => void
}

const Paging: FC<PagingProps> = ({
  className,
  goToPage,
  isLoading,
  nextPage,
  paging,
  prevPage,
}) => {
  // Number() matches the coercion the old arithmetic relied on when a field
  // is missing.
  const currentIndex = Number(paging.currentPage) - 1
  const lastPage = Math.ceil(Number(paging.count) / Number(paging.pageSize))
  const spaceBetween = 2
  const from = Math.max(0, currentIndex + 1 - spaceBetween)
  const to = Math.min(
    lastPage,
    (currentIndex || currentIndex + 1) + spaceBetween,
  )
  const pageRange = range(from, to)
  const noPages = pageRange.length < 1
  if (noPages && !(paging.next || paging.previous)) {
    return null
  }
  return (
    <Row
      className={cn('paging justify-content-end table-column py-2', className)}
      style={isLoading ? { opacity: 0.5 } : {}}
    >
      {!!paging.count && (
        <span className='fs-caption text-muted'>
          {currentIndex * Number(paging.pageSize) + 1}-
          {Math.min((currentIndex + 1) * Number(paging.pageSize), paging.count)}{' '}
          of {paging.count}
        </span>
      )}
      <Button
        disabled={isLoading || !paging.previous}
        className='icon fs-small page'
        onClick={() => prevPage?.()}
      >
        <div>
          <IonIcon icon={chevronBackOutline} />
        </div>
      </Button>
      {paging.currentPage ? (
        <Row>
          {!pageRange.includes(0) && !noPages && (
            <>
              <BareButton
                className={cn({
                  'active': currentIndex === 1,
                  'fs-small page': true,
                })}
                onClick={
                  paging.currentPage === 1 + 1 ? undefined : () => goToPage?.(1)
                }
              >
                {1}
              </BareButton>
              {!pageRange.includes(1) && !noPages && (
                <div
                  className={cn({
                    'fs-small page': true,
                  })}
                >
                  ...
                </div>
              )}
            </>
          )}
          {!noPages &&
            map(pageRange, (index) => (
              <BareButton
                key={index}
                className={cn({
                  'active': currentIndex === index,
                  'fs-small page': true,
                })}
                onClick={
                  paging.currentPage === index + 1
                    ? undefined
                    : () => goToPage?.(index + 1)
                }
              >
                {index + 1}
              </BareButton>
            ))}
          {!noPages &&
            !pageRange.includes(lastPage - 1) &&
            !pageRange.includes(lastPage - 2) && (
              <>
                <div
                  className={cn({
                    page: true,
                  })}
                  onClick={
                    paging.currentPage === lastPage + 1
                      ? undefined
                      : () => goToPage?.(1)
                  }
                >
                  ...
                </div>
              </>
            )}
          {!noPages && !pageRange.includes(lastPage - 1) && (
            <>
              <BareButton
                className={cn({
                  'active': currentIndex === lastPage,
                  'page fs-small': true,
                })}
                onClick={
                  paging.currentPage === lastPage
                    ? undefined
                    : () => goToPage?.(lastPage)
                }
              >
                {lastPage}
              </BareButton>
            </>
          )}
        </Row>
      ) : (
        !!paging.page && (
          <span>
            Page {paging.page}
            {paging.pageSize && paging.count
              ? ` of ${Math.ceil(paging.count / paging.pageSize)}`
              : ''}
          </span>
        )
      )}
      <Button
        className='icon fs-small page'
        disabled={isLoading || !paging.next}
        onClick={() => nextPage?.()}
      >
        <div>
          <IonIcon icon={chevronForwardOutline} />
        </div>
      </Button>
    </Row>
  )
}

Paging.displayName = 'Paging'

export default memo(Paging)
