import {
  isHiddenUnderMore,
  SDK_LANGS,
  SdkLang,
  splitSdkLangs,
} from 'components/connect/sdkLangs'

// The logos pull in Utils and its Flux stores, which Jest can't load.
jest.mock('components/connect/logos', () => ({}))

const labelsOf = (langs: SdkLang[]) => langs.map((lang) => lang.label)
const pick = (labels: string[]) =>
  SDK_LANGS.filter((lang) => labels.includes(lang.label))

describe('splitSdkLangs', () => {
  it.each`
    labels                             | popular                    | rest
    ${['React', '.NET', 'JavaScript']} | ${['React', 'JavaScript']} | ${['.NET']}
    ${['.NET', 'Rust']}                | ${[]}                      | ${['.NET', 'Rust']}
    ${[]}                              | ${[]}                      | ${[]}
  `('$labels → popular $popular, rest $rest', ({ labels, popular, rest }) => {
    const split = splitSdkLangs(pick(labels))
    expect([labelsOf(split.popular), labelsOf(split.rest)]).toEqual([
      popular,
      rest,
    ])
  })
})

describe('SDK_LANGS', () => {
  it('lists the popular SDKs in their display order', () => {
    expect(labelsOf(splitSdkLangs(SDK_LANGS).popular)).toEqual([
      'React',
      'JavaScript',
      'Node.js',
      'Python',
      'Go',
      'Ruby',
    ])
  })
})

describe('docs links', () => {
  it('gives every SDK a Flagsmith docs page', () => {
    expect(
      SDK_LANGS.filter(
        (lang) => !lang.docsUrl.startsWith('https://docs.flagsmith.com/'),
      ),
    ).toEqual([])
  })
})

describe('isHiddenUnderMore', () => {
  it.each`
    label      | moreOpen | expected
    ${'curl'}  | ${false} | ${true}
    ${'curl'}  | ${true}  | ${false}
    ${'React'} | ${false} | ${false}
    ${'React'} | ${true}  | ${false}
  `(
    '$label, More open $moreOpen → $expected',
    ({ expected, label, moreOpen }) => {
      expect(isHiddenUnderMore(pick([label])[0], moreOpen)).toBe(expected)
    },
  )
})
