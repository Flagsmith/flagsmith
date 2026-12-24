import getExpiryDate from 'components/pages/organisation-settings/tabs/edge-server/getExpiryDate'

const now = new Date('2026-12-23T14:05:00Z')

describe('getExpiryDate', () => {
  it.each([
    ['midnight today', '2026-12-23T00:00:00Z'],
    ['this very moment', '2026-12-23T14:05:00Z'],
    ['59 minutes from now', '2026-12-23T15:04:00Z'],
  ])('returns one hour from now when the picked date is %s', (_, picked) => {
    // Given
    const pickedDate = new Date(picked)

    // When
    const expiryDate = getExpiryDate(pickedDate, now)

    // Then
    expect(expiryDate.toISOString()).toBe('2026-12-23T15:05:00.000Z')
  })

  it.each([
    ['exactly one hour from now', '2026-12-23T15:05:00Z'],
    ['next month', '2027-01-15T00:00:00Z'],
  ])('keeps the picked date when it is %s', (_, picked) => {
    // Given
    const pickedDate = new Date(picked)

    // When
    const expiryDate = getExpiryDate(pickedDate, now)

    // Then
    expect(expiryDate).toEqual(pickedDate)
  })
})
