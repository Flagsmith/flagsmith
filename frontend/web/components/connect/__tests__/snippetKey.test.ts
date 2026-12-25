import {
  SERVER_KEY_PLACEHOLDER,
  getSnippetKey,
} from 'components/connect/snippetKey'

describe('getSnippetKey', () => {
  it.each`
    keyType     | serverKey    | expected
    ${'client'} | ${'ser.abc'} | ${'env-key'}
    ${'client'} | ${undefined} | ${'env-key'}
    ${'server'} | ${'ser.abc'} | ${'ser.abc'}
    ${'server'} | ${null}      | ${SERVER_KEY_PLACEHOLDER}
    ${'server'} | ${undefined} | ${SERVER_KEY_PLACEHOLDER}
  `(
    '$keyType SDK with server key $serverKey → $expected',
    ({ expected, keyType, serverKey }) => {
      expect(
        getSnippetKey({ environmentKey: 'env-key', keyType, serverKey }),
      ).toBe(expected)
    },
  )
})
