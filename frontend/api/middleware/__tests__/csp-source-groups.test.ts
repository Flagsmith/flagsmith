import { sourcesFor } from '../csp-source-groups'

describe('sourcesFor', () => {
  it('lists a host required by several groups only once', () => {
    // Given
    const groups = [
      { connectSrc: ['api.example.com'] },
      { connectSrc: ['api.example.com', 'events.example.com'] },
    ]

    // When
    const sources = sourcesFor(groups, 'connectSrc')

    // Then
    expect(sources).toEqual(['api.example.com', 'events.example.com'])
  })

  it('omits hosts already allowed by a wildcard, but keeps the bare domain', () => {
    // Given
    const groups = [
      { imgSrc: ['www.example.com', 'example.com'] },
      { imgSrc: ['*.example.com'] },
    ]

    // When
    const sources = sourcesFor(groups, 'imgSrc')

    // Then
    expect(sources).toEqual(['example.com', '*.example.com'])
  })

  it('skips groups that do not use the directive', () => {
    // Given
    const groups = [
      { scriptSrc: ['js.example.com'] },
      { frameSrc: ['app.example.com'] },
    ]

    // When
    const sources = sourcesFor(groups, 'frameSrc')

    // Then
    expect(sources).toEqual(['app.example.com'])
  })
})
