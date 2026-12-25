import { getSdkSnippet } from 'components/connect/sdkSnippets'
import { SDK_LANGS } from 'components/connect/sdkLangs'

// constants and the logos pull in Utils and its Flux stores, which Jest can't
// load. The snippets themselves don't need either.
jest.mock('common/utils/utils', () => ({ isSaas: () => true }))
jest.mock('components/pages/IntegrationsPage', () => ({}))
jest.mock('components/connect/logos', () => ({}))

describe('getSdkSnippet', () => {
  it.each(SDK_LANGS.map((lang) => [lang.label, lang]))(
    '%s has its snippets, with the key and flag filled in',
    (_, lang) => {
      const snippet = getSdkSnippet(lang, 'env-key-123', 'my_flag')
      expect(snippet.wire).toContain('env-key-123')
      // A direct API call lists every flag and has nothing to install.
      if (lang.directApi) return
      expect(snippet.install).not.toBe('')
      expect(snippet.wire).toContain('my_flag')
    },
  )
})
