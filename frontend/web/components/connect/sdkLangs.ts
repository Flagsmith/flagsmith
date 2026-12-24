import { ComponentType } from 'react'
import { CodeIcon } from 'components/icons'
import {
  DotnetLogo,
  FlutterLogo,
  GoLogo,
  IosLogo,
  JavaLogo,
  JavascriptLogo,
  NextjsLogo,
  NodejsLogo,
  PhpLogo,
  PythonLogo,
  ReactLogo,
  RubyLogo,
  RustLogo,
} from './logos'

// Which environment key the SDK takes: client-side SDKs run where users can
// read the key, server-side ones keep a secret one.
export type SdkKeyType = 'client' | 'server'

export type SdkLang = {
  label: string
  // Key into codeHelp's INSTALL and INIT maps. Differs from the display label,
  // e.g. 'Node JS' (not 'Node.js') and 'Next.js' (not 'Next.js (app router)').
  codeHelpKey: string
  // codeHelp keys INIT per router for Next.js ('Next.js (app router)' / '(pages
  // router)') but INSTALL by plain 'Next.js'. Set this where the INIT key differs
  // from codeHelpKey, so the wire snippet still resolves; defaults to codeHelpKey.
  initKey?: string
  // highlight.js language for the wire snippet (install is always shell).
  language: string
  // Brand logo component for the chip. Imported by name so unreferenced logos
  // shake out of the bundle.
  logo: ComponentType
  // Popular SDKs show as quick-pick chips; the rest live behind "More".
  popular: boolean
  keyType: SdkKeyType
  docsUrl: string
  // Calls the API directly: nothing to install and no SDK defaults.
  directApi?: boolean
}

// Order matters: popular ones first (chips), then the long tail.
// React Native reuses the React logo; both Next.js routers share the Next mark.
export const SDK_LANGS: SdkLang[] = [
  {
    codeHelpKey: 'React',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/client-side-sdks/react',
    keyType: 'client',
    label: 'React',
    language: 'javascript',
    logo: ReactLogo,
    popular: true,
  },
  {
    codeHelpKey: 'JavaScript',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/client-side-sdks/javascript',
    keyType: 'client',
    label: 'JavaScript',
    language: 'javascript',
    logo: JavascriptLogo,
    popular: true,
  },
  {
    codeHelpKey: 'Node JS',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/server-side?language=nodejs',
    keyType: 'server',
    label: 'Node.js',
    language: 'javascript',
    logo: NodejsLogo,
    popular: true,
  },
  {
    codeHelpKey: 'Python',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/server-side?language=python',
    keyType: 'server',
    label: 'Python',
    language: 'python',
    logo: PythonLogo,
    popular: true,
  },
  {
    codeHelpKey: 'Go',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/server-side?language=go',
    keyType: 'server',
    label: 'Go',
    language: 'go',
    logo: GoLogo,
    popular: true,
  },
  {
    codeHelpKey: 'Ruby',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/server-side?language=ruby',
    keyType: 'server',
    label: 'Ruby',
    language: 'ruby',
    logo: RubyLogo,
    popular: true,
  },
  {
    codeHelpKey: '.NET',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/server-side?language=dotnet',
    keyType: 'server',
    label: '.NET',
    language: 'csharp',
    logo: DotnetLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Flutter',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/client-side-sdks/flutter',
    keyType: 'client',
    label: 'Flutter',
    language: 'dart',
    logo: FlutterLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Next.js',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/client-side-sdks/nextjs-and-ssr',
    initKey: 'Next.js (app router)',
    keyType: 'client',
    label: 'Next.js (app router)',
    language: 'javascript',
    logo: NextjsLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Next.js',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/client-side-sdks/nextjs-and-ssr',
    initKey: 'Next.js (pages router)',
    keyType: 'client',
    label: 'Next.js (pages router)',
    language: 'javascript',
    logo: NextjsLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Java',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/server-side?language=java',
    keyType: 'server',
    label: 'Java',
    language: 'java',
    logo: JavaLogo,
    popular: false,
  },
  {
    codeHelpKey: 'PHP',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/server-side?language=php',
    keyType: 'server',
    label: 'PHP',
    language: 'php',
    logo: PhpLogo,
    popular: false,
  },
  {
    codeHelpKey: 'React Native',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/client-side-sdks/react',
    keyType: 'client',
    label: 'React Native',
    language: 'javascript',
    logo: ReactLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Rust',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/server-side?language=rust',
    keyType: 'server',
    label: 'Rust',
    language: 'rust',
    logo: RustLogo,
    popular: false,
  },
  {
    codeHelpKey: 'iOS',
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/sdks/client-side-sdks/ios',
    keyType: 'client',
    label: 'iOS',
    language: 'swift',
    logo: IosLogo,
    popular: false,
  },
  {
    codeHelpKey: 'curl',
    directApi: true,
    docsUrl:
      'https://docs.flagsmith.com/integrating-with-flagsmith/flagsmith-api-overview',
    keyType: 'client',
    label: 'curl',
    language: 'bash',
    logo: CodeIcon,
    popular: false,
  },
]

export const splitSdkLangs = (
  langs: SdkLang[],
): { popular: SdkLang[]; rest: SdkLang[] } => ({
  popular: langs.filter((lang) => lang.popular),
  rest: langs.filter((lang) => !lang.popular),
})

// A selection in the long tail is hidden while More is collapsed, so More
// stands in for it.
export const isHiddenUnderMore = (
  selected: SdkLang,
  moreOpen: boolean,
): boolean => !moreOpen && !selected.popular
