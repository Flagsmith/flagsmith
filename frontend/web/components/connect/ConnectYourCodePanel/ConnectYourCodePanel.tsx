import React, { FC, ReactNode, useState } from 'react'
import classNames from 'classnames'
import Chip from 'components/base/Chip'
import Link from 'components/base/link'
import { ExternalLinkIcon } from 'components/icons'
import { BodyText } from 'components/base/typography'
import CodeCard from 'components/connect/CodeCard'
import SdkList from 'components/connect/SdkList'
import SdkPicker from 'components/connect/SdkPicker'
import StepHeading from 'components/connect/StepHeading'
import { getSdkSnippet } from 'components/connect/sdkSnippets'
import { SDK_LANGS, SdkLang } from 'components/connect/sdkLangs'
import { ServerSideKey } from 'components/connect/hooks/useServerSideKey'
import KeyNote from './KeyNote'
import ServerKeyBanner from './ServerKeyBanner'
import './ConnectYourCodePanel.scss'

type PackageManager = 'npm' | 'yarn'

const PACKAGE_MANAGERS: PackageManager[] = ['npm', 'yarn']

// Never the client key: a server SDK rejects it, which looks like a broken setup.
const SERVER_KEY_PLACEHOLDER = '<YOUR_SERVER_SIDE_KEY>'

const getWireHeading = (directApi: boolean, chips: boolean) => {
  if (directApi) return 'Request your flags'
  if (chips) return 'Initialise it and read your flag'
  return 'Wire it in & take instant control of what users see'
}

// Sits on the first step's row, so it follows the chosen SDK.
const SdkDocsLink: FC<{ lang: SdkLang }> = ({ lang }) => (
  <Link href={lang.docsUrl} target='_blank'>
    {lang.directApi ? 'API docs' : `${lang.label} docs`}
    <ExternalLinkIcon width={14} aria-hidden />
  </Link>
)

// The chosen SDK as an accent badge (logo and label), matching the picker's
// selected chip. Labels the install card when it has no package manager pills.
const SdkBadge: FC<{ lang: SdkLang }> = ({ lang }) => {
  const Logo = lang.logo
  return (
    <Chip variant='accent' className='font-weight-medium'>
      <Logo />
      {lang.label}
    </Chip>
  )
}

export type ConnectYourCodePanelProps = {
  environmentKey: string
  // Setup still running: no environment key or flag yet.
  loading?: boolean
  featureName: string
  // Each callback gets the chosen SDK's label.
  onCopyInstall?: (sdk: string) => void
  onCopyWire?: (sdk: string) => void
  onSelectSdk?: (sdk: string) => void
  // When given, server-side SDKs are wired with it instead of the client key.
  serverSideKey?: ServerSideKey
  // chips: one row of SDK chips at every width, for pages where the panel
  // shares the space. list: an SDK list beside the code from xl.
  layout?: 'list' | 'chips'
  // An optional step after wiring, given the chosen SDK.
  extraStep?: (lang: SdkLang) => ReactNode
}

// "Connect your code" tab: pick an SDK, then copy the install and wire
// snippets, pre-filled with the real env key and flag passed in. From xl the
// SDKs are a list beside the code; below it, a chip row above it. The copy
// actions feed the verify checklist.
const ConnectYourCodePanel: FC<ConnectYourCodePanelProps> = ({
  environmentKey,
  extraStep,
  featureName,
  layout = 'list',
  loading,
  onCopyInstall,
  onCopyWire,
  onSelectSdk,
  serverSideKey,
}) => {
  const chips = layout === 'chips'
  // The features page leads with plain JavaScript, as most first apps are web.
  const [sdkLang, setSdkLang] = useState<SdkLang>(
    () =>
      (chips && SDK_LANGS.find(({ label }) => label === 'JavaScript')) ||
      SDK_LANGS[0],
  )
  const [installPm, setInstallPm] = useState<PackageManager>('npm')

  const serverSide = sdkLang.keyType === 'server'
  const directApi = !!sdkLang.directApi
  const serverKey = serverSide ? serverSideKey?.key : null
  const serverKeyMissing = serverSide && !!serverSideKey?.missing
  const sdkSnippet = getSdkSnippet(
    sdkLang,
    serverKey ?? (serverKeyMissing ? SERVER_KEY_PLACEHOLDER : environmentKey),
    featureName,
  )
  const wireLoading = loading || (serverSide && !!serverSideKey?.loading)
  const installCode =
    sdkSnippet.installYarn && installPm === 'yarn'
      ? sdkSnippet.installYarn
      : sdkSnippet.install

  const selectSdk = (lang: SdkLang) => {
    if (lang.label === sdkLang.label) return
    setSdkLang(lang)
    if (lang.keyType === 'server') serverSideKey?.request()
    onSelectSdk?.(lang.label)
  }

  return (
    <div className={`connect-your-code connect-your-code--${layout}`}>
      <div className='connect-your-code__list'>
        <SdkList selected={sdkLang} onSelect={selectSdk} />
      </div>
      <div className='connect-your-code__main d-flex flex-column gap-4'>
        <div className='connect-your-code__picker'>
          <SdkPicker selected={sdkLang} onSelect={selectSdk} />
        </div>
        {!directApi && (
          <div>
            <div className='mb-2 d-flex align-items-center justify-content-between gap-2'>
              <StepHeading step={1}>Install the SDK</StepHeading>
              <SdkDocsLink lang={sdkLang} />
            </div>
            <CodeCard
              code={installCode}
              language='bash'
              onCopy={() => onCopyInstall?.(sdkLang.label)}
              copyLabel='Copy install command'
              compact={chips}
              headerLeft={
                sdkSnippet.installYarn ? (
                  <div className='connect-your-code__pm d-inline-flex'>
                    {PACKAGE_MANAGERS.map((pm) => (
                      <button
                        key={pm}
                        type='button'
                        className={classNames('connect-your-code__pm-opt', {
                          'connect-your-code__pm-opt--active': installPm === pm,
                        })}
                        onClick={() => setInstallPm(pm)}
                      >
                        <BodyText inline size='xs' weight='semibold'>
                          {pm}
                        </BodyText>
                      </button>
                    ))}
                  </div>
                ) : (
                  <SdkBadge lang={sdkLang} />
                )
              }
            />
          </div>
        )}
        <div>
          <div className='mb-2 d-flex align-items-center justify-content-between gap-2'>
            <StepHeading step={directApi ? 1 : 2}>
              {getWireHeading(directApi, chips)}
            </StepHeading>
            {directApi && <SdkDocsLink lang={sdkLang} />}
          </div>
          {serverKeyMissing && serverSideKey && (
            <ServerKeyBanner serverSideKey={serverSideKey} />
          )}
          <CodeCard
            code={sdkSnippet.wire}
            language={sdkSnippet.language}
            onCopy={() => onCopyWire?.(sdkLang.label)}
            loading={wireLoading}
            compact={chips}
            copyLabel='Copy code snippet'
          />
          <KeyNote
            chips={chips}
            serverKey={serverKey}
            missing={serverKeyMissing}
          />
        </div>
        {!directApi && extraStep?.(sdkLang)}
      </div>
    </div>
  )
}

export default ConnectYourCodePanel
