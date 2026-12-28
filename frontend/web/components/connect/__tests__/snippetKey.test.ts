import {
  SERVER_KEY_PLACEHOLDER,
  getSnippetKey,
} from 'components/connect/snippetKey'

describe('getSnippetKey', () => {
  it.each`
    keyType     | expected
    ${'client'} | ${'env-key'}
    ${'server'} | ${SERVER_KEY_PLACEHOLDER}
  `('$keyType SDK: $expected', ({ expected, keyType }) => {
    expect(getSnippetKey({ environmentKey: 'env-key', keyType })).toBe(expected)
  })
})
