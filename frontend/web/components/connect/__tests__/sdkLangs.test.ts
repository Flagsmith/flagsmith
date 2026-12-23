import {
  SDK_LANGS,
  SdkLang,
  getKeyTypeLabel,
  splitSdkLangs,
} from 'components/connect/sdkLangs'

// The logos pull in Utils and its Flux stores, which Jest can't load.
jest.mock('components/connect/logos', () => ({}))

describe('getKeyTypeLabel', () => {
  it.each`
    keyType     | expected
    ${'client'} | ${'Client-side key'}
    ${'server'} | ${'Server-side key'}
  `('$keyType → $expected', ({ expected, keyType }) => {
    expect(getKeyTypeLabel(keyType)).toBe(expected)
  })
})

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
