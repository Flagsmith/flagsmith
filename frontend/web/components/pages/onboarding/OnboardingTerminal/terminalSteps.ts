export type TerminalStep = { done: boolean; label: string }

export type TerminalStepsInput = {
  connected: boolean
  featureName: string
  installCopied: boolean
  // The chosen SDK calls the API directly, so there is nothing to install.
  noInstall?: boolean
  snippetCopied: boolean
}

export const getTerminalSteps = ({
  connected,
  featureName,
  installCopied,
  noInstall,
  snippetCopied,
}: TerminalStepsInput): TerminalStep[] => [
  ...(noInstall
    ? []
    : [{ done: installCopied, label: 'Copy install command' }]),
  { done: snippetCopied, label: 'Copy code snippet' },
  {
    done: connected,
    label: featureName
      ? `First evaluation of '${featureName}'`
      : 'First evaluation of your flag',
  },
]
