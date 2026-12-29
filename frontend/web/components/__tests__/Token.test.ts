import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Token from 'components/Token'
import Utils from 'common/utils/utils'

let mockPressCopy: () => void

jest.mock('common/utils/utils', () => ({ copyToClipboard: jest.fn() }))
jest.mock('components/base/forms/Input', () => () => null)
jest.mock(
  'components/base/forms/Button',
  () =>
    ({ onClick }: { onClick: () => void }) => {
      mockPressCopy = onClick
      return null
    },
)

describe('Token', () => {
  it('reports a copy once the clipboard has the token', async () => {
    // Given
    const onCopied = jest.fn()
    jest.mocked(Utils.copyToClipboard).mockResolvedValue(undefined)
    renderToStaticMarkup(
      createElement(Token, { onCopied, show: true, token: 'secret-key' }),
    )

    // When
    mockPressCopy()
    await Promise.resolve()

    // Then
    expect(Utils.copyToClipboard).toHaveBeenCalledWith('secret-key')
    expect(onCopied).toHaveBeenCalledTimes(1)
  })
})
