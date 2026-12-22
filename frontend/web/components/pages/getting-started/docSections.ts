import {
  CodeIcon,
  CompareIcon,
  FeaturesIcon,
  FileTextIcon,
  IconComponent,
  LayersIcon,
  LockIcon,
  SettingsIcon,
  ShieldIcon,
} from 'components/icons'

export type DocCard = {
  title: string
  description: string
  href: string
  icon: IconComponent
  // Reading time in minutes, where main shows one.
  minutes?: number
  // A short tag on the card, such as the SDK the app connected with.
  badge?: string
}

export type DocSection = {
  title: string
  description?: string
  cards: DocCard[]
}

const DOCS = 'https://docs.flagsmith.com'

type SectionInput = {
  isSaas: boolean
  // The SDK the app first read flags with, once it has.
  sdkLabel: string | null
}

// Grouped like the docs landing page. Main's resources keep their links and
// reading times.
export const getDocSections = ({
  isSaas,
  sdkLabel,
}: SectionInput): DocSection[] => [
  {
    cards: [
      {
        description:
          'Everything you need to get up and running with Flagsmith.',
        href: `${DOCS}/quickstart/`,
        icon: FileTextIcon,
        minutes: 5,
        title: 'Quick Start Guide',
      },
      {
        description: 'Familiarise yourself with Flagsmith’s features.',
        href: `${DOCS}/basic-features/`,
        icon: FeaturesIcon,
        minutes: 1,
        title: 'Feature Overview',
      },
      {
        description: 'Concepts and basics.',
        href: `${DOCS}/getting-started/feature-flags`,
        icon: LayersIcon,
        title: 'What are feature flags?',
      },
      {
        description: 'How Flagsmith works, and its components.',
        href: `${DOCS}/flagsmith-concepts/platform-architecture`,
        icon: SettingsIcon,
        title: 'Platform architecture',
      },
    ],
    description: 'The ideas behind flags, and your first steps with them.',
    title: 'Introduction to Flagsmith',
  },
  {
    cards: [
      sdkLabel
        ? {
            badge: 'Your SDK',
            description: `Install, initialise and read flags with the ${sdkLabel} SDK.`,
            href: `${DOCS}/integrating-with-flagsmith/sdks/`,
            icon: CodeIcon,
            title: `${sdkLabel} SDK`,
          }
        : {
            description:
              'Pick the SDK for your stack and read your first flag.',
            href: `${DOCS}/integrating-with-flagsmith/sdks/`,
            icon: CodeIcon,
            title: 'All SDKs',
          },
      {
        description: 'Web, React Native, iOS, Android and more.',
        href: `${DOCS}/integrating-with-flagsmith/sdks/client-side-sdks/`,
        icon: CodeIcon,
        title: 'Client-side SDKs',
      },
      {
        description: 'Node, Python, Java, Go, .NET and more.',
        href: `${DOCS}/integrating-with-flagsmith/sdks/server-side`,
        icon: CodeIcon,
        title: 'Server-side SDKs',
      },
      {
        description: 'Use Flagsmith through OpenFeature, or the REST API.',
        href: `${DOCS}/integrating-with-flagsmith/openfeature/`,
        icon: CompareIcon,
        title: 'OpenFeature and the API',
      },
    ],
    description: 'Read your flags from your code.',
    title: 'Integrating with Flagsmith',
  },
  {
    cards: [
      {
        description:
          'Integrate Flagsmith’s features into your existing tech stack.',
        href: `${DOCS}/integrations/`,
        icon: LayersIcon,
        minutes: 1,
        title: 'Integrations',
      },
      // Same switch as main: SaaS users see hosting options, self-hosted
      // users see what the paid versions add.
      isSaas
        ? {
            description:
              'Explore private cloud and on-prem hosting options for additional security.',
            href: 'https://www.flagsmith.com/on-premises-and-private-cloud-hosting',
            icon: ShieldIcon,
            minutes: 5,
            title: 'Self-hosting overview',
          }
        : {
            description:
              'Compare Flagsmith’s free open source and commercial features.',
            href: `${DOCS}/version-comparison`,
            icon: ShieldIcon,
            minutes: 1,
            title: 'Version comparison',
          },
      {
        description: 'Authentication, permissions and platform configuration.',
        href: `${DOCS}/administration-and-security/`,
        icon: LockIcon,
        title: 'Platform administration',
      },
    ],
    title: 'Configuration and deployment',
  },
]
