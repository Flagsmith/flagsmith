import { getSamlRedirect } from 'common/utils/samlRedirect'

const IDP_URL = 'https://idp.example.com/sso?SAMLRequest=abc'

describe('getSamlRedirect', () => {
  it.each`
    res                                   | expected
    ${{ headers: { Location: IDP_URL } }} | ${IDP_URL}
    ${{ headers: { Location: '' } }}      | ${null}
    ${{ headers: {} }}                    | ${null}
    ${{}}                                 | ${null}
    ${undefined}                          | ${null}
  `('$res → $expected', ({ expected, res }) => {
    expect(getSamlRedirect(res)).toBe(expected)
  })
})
