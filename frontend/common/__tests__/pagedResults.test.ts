import { isCurrentPage, mergePagedResults } from 'common/pagedResults'

describe('isCurrentPage', () => {
  it('matches the page and search that were requested', () => {
    expect(isCurrentPage({ page: 1, q: 'beta' }, 1, 'beta')).toBe(true)
  })

  it('treats a missing search as an empty search', () => {
    expect(isCurrentPage({ page: 1 }, 1, '')).toBe(true)
  })

  it('rejects a response from an earlier search or page', () => {
    expect(isCurrentPage({ page: 1, q: '' }, 1, 'beta')).toBe(false)
    expect(isCurrentPage({ page: 2, q: 'beta' }, 1, 'beta')).toBe(false)
    expect(isCurrentPage(undefined, 1, '')).toBe(false)
  })
})

describe('mergePagedResults', () => {
  const first = { next: 'page-2', results: [{ id: 1 }] }
  const second = { results: [{ id: 2 }] }

  it('replaces the list on the first page', () => {
    expect(mergePagedResults(first, second, 1)).toEqual(second)
  })

  it('appends a later page onto the pages already loaded', () => {
    expect(mergePagedResults(first, second, 2)).toEqual({
      results: [{ id: 1 }, { id: 2 }],
    })
  })

  it('uses the new page when nothing has been loaded yet', () => {
    expect(mergePagedResults(null, second, 2)).toEqual(second)
  })
})
