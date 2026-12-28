import { getTerminalSteps } from 'components/pages/onboarding/OnboardingTerminal/terminalSteps'

const base = {
  connected: false,
  featureName: 'demo',
  installCopied: false,
  snippetCopied: false,
}

describe('getTerminalSteps', () => {
  it.each`
    noInstall    | expected
    ${undefined} | ${['Copy install command', 'Copy code snippet', "First evaluation of 'demo'"]}
    ${false}     | ${['Copy install command', 'Copy code snippet', "First evaluation of 'demo'"]}
    ${true}      | ${['Copy code snippet', "First evaluation of 'demo'"]}
  `('noInstall $noInstall: $expected', ({ expected, noInstall }) => {
    expect(
      getTerminalSteps({ ...base, noInstall }).map((step) => step.label),
    ).toEqual(expected)
  })

  it.each`
    installCopied | snippetCopied | connected | expected
    ${false}      | ${false}      | ${false}  | ${[false, false, false]}
    ${true}       | ${true}       | ${false}  | ${[true, true, false]}
    ${true}       | ${true}       | ${true}   | ${[true, true, true]}
  `(
    'install $installCopied, snippet $snippetCopied, connected $connected',
    ({ connected, expected, installCopied, snippetCopied }) => {
      expect(
        getTerminalSteps({
          ...base,
          connected,
          installCopied,
          snippetCopied,
        }).map((step) => step.done),
      ).toEqual(expected)
    },
  )

  it('names the flag only when there is one', () => {
    expect(getTerminalSteps({ ...base, featureName: '' })[2].label).toBe(
      'First evaluation of your flag',
    )
  })
})
