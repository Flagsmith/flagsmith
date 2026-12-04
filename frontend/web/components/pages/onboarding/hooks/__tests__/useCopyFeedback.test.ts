import { useCopyFeedback } from 'components/pages/onboarding/hooks/useCopyFeedback'

const setCopied = jest.fn()
const copyToClipboard = jest.fn()

// The hook only calls other hooks, so with those mocked it runs as a function
jest.mock('react', () => ({
  useEffect: jest.fn(),
  useRef: () => ({ current: undefined }),
  useState: (initial: boolean) => [initial, setCopied],
}))
// Utils pulls in the Flux stores, which Jest can't load
jest.mock('common/utils/utils', () => ({
  __esModule: true,
  default: { copyToClipboard: (text: string) => copyToClipboard(text) },
}))

beforeEach(() => {
  jest.useFakeTimers()
  setCopied.mockReset()
  copyToClipboard.mockReset()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('useCopyFeedback', () => {
  it('resolves true and flashes copied when the write succeeds', async () => {
    copyToClipboard.mockResolvedValue(undefined)
    const { copy } = useCopyFeedback()

    expect(await copy('npm i')).toBe(true)

    expect(setCopied).toHaveBeenCalledWith(true)
  })

  it('resolves false and leaves copied off when the write fails', async () => {
    copyToClipboard.mockRejectedValue(new Error('denied'))
    const { copied, copy } = useCopyFeedback()

    expect(await copy('npm i')).toBe(false)

    expect(copied).toBe(false)
    expect(setCopied).not.toHaveBeenCalled()
  })
})
