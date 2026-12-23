import { ComponentType } from 'react'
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
}

// Order matters: popular ones first (chips, and the list's Popular group),
// then the long tail.
// React Native reuses the React logo; both Next.js routers share the Next mark.
export const SDK_LANGS: SdkLang[] = [
  {
    codeHelpKey: 'React',
    keyType: 'client',
    label: 'React',
    language: 'javascript',
    logo: ReactLogo,
    popular: true,
  },
  {
    codeHelpKey: 'JavaScript',
    keyType: 'client',
    label: 'JavaScript',
    language: 'javascript',
    logo: JavascriptLogo,
    popular: true,
  },
  {
    codeHelpKey: 'Node JS',
    keyType: 'server',
    label: 'Node.js',
    language: 'javascript',
    logo: NodejsLogo,
    popular: true,
  },
  {
    codeHelpKey: 'Python',
    keyType: 'server',
    label: 'Python',
    language: 'python',
    logo: PythonLogo,
    popular: true,
  },
  {
    codeHelpKey: 'Go',
    keyType: 'server',
    label: 'Go',
    language: 'go',
    logo: GoLogo,
    popular: true,
  },
  {
    codeHelpKey: 'Ruby',
    keyType: 'server',
    label: 'Ruby',
    language: 'ruby',
    logo: RubyLogo,
    popular: true,
  },
  {
    codeHelpKey: '.NET',
    keyType: 'server',
    label: '.NET',
    language: 'csharp',
    logo: DotnetLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Flutter',
    keyType: 'client',
    label: 'Flutter',
    language: 'dart',
    logo: FlutterLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Next.js',
    initKey: 'Next.js (app router)',
    keyType: 'client',
    label: 'Next.js (app router)',
    language: 'javascript',
    logo: NextjsLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Next.js',
    initKey: 'Next.js (pages router)',
    keyType: 'client',
    label: 'Next.js (pages router)',
    language: 'javascript',
    logo: NextjsLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Java',
    keyType: 'server',
    label: 'Java',
    language: 'java',
    logo: JavaLogo,
    popular: false,
  },
  {
    codeHelpKey: 'PHP',
    keyType: 'server',
    label: 'PHP',
    language: 'php',
    logo: PhpLogo,
    popular: false,
  },
  {
    codeHelpKey: 'React Native',
    keyType: 'client',
    label: 'React Native',
    language: 'javascript',
    logo: ReactLogo,
    popular: false,
  },
  {
    codeHelpKey: 'Rust',
    keyType: 'server',
    label: 'Rust',
    language: 'rust',
    logo: RustLogo,
    popular: false,
  },
  {
    codeHelpKey: 'iOS',
    keyType: 'client',
    label: 'iOS',
    language: 'swift',
    logo: IosLogo,
    popular: false,
  },
]

export const splitSdkLangs = (
  langs: SdkLang[],
): { popular: SdkLang[]; rest: SdkLang[] } => ({
  popular: langs.filter((lang) => lang.popular),
  rest: langs.filter((lang) => !lang.popular),
})

export const getKeyTypeLabel = (keyType: SdkKeyType): string =>
  keyType === 'client' ? 'Client-side key' : 'Server-side key'
