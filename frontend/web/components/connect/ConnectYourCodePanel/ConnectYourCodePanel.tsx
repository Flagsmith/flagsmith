import React, { FC, useState } from 'react'
import classNames from 'classnames'
import Chip from 'components/base/Chip'
import Link from 'components/base/link'
import { ExternalLinkIcon } from 'components/icons'
import { BodyText } from 'components/base/typography'
import CodeCard from 'components/connect/CodeCard'
import SdkPicker from 'components/connect/SdkPicker'
import StepHeading from 'components/connect/StepHeading'
import { getSdkSnippet } from 'components/connect/sdkSnippets'
import { SDK_LANGS, SdkLang } from 'components/connect/sdkLangs'
import { getSnippetKey } from 'components/connect/snippetKey'
import { ServerSideKey } from 'components/connect/hooks/useServerSideKey'
import KeyNote from './KeyNote'
import ServerKeyBanner from './ServerKeyBanner'
import './ConnectYourCodePanel.scss'

type PackageManager = 'npm' | 'yarn'

const PACKAGE_MANAGERS: PackageManager[] = ['npm', 'yarn']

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
    <Chip variant='accent'>
      <Logo />
      <BodyText inline size='sm' weight='medium'>
        {lang.label}
      </BodyText>
    </Chip>
  )
}

export type ConnectYourCodePanelProps = {
  environmentKey: string
  // Setup still running: no environment key or flag yet.
  loading?: boolean
  featureName: string
  // The copy callbacks get the chosen SDK's label.
  onCopyInstall?: (sdk: string) => void
  onCopyWire?: (sdk: string) => void
  onSelectSdk?: (lang: SdkLang) => void
  // Fills server SDK snippets; without it they show a placeholder.
  serverSideKey?: ServerSideKey
}

// "Connect your code" tab: pick an SDK, then copy the install and wire
// snippets. Client snippets carry the environment key, server ones a
// placeholder. The copy actions feed the verify checklist.
const ConnectYourCodePanel: FC<ConnectYourCodePanelProps> = ({
  environmentKey,
  featureName,
  loading,
  onCopyInstall,
  onCopyWire,
  onSelectSdk,
  serverSideKey,
}) => {
  const [sdkLang, setSdkLang] = useState<SdkLang>(SDK_LANGS[0])
  const [installPm, setInstallPm] = useState<PackageManager>('npm')

  const directApi = !!sdkLang.directApi
  const serverSide = sdkLang.keyType === 'server'
  const serverKey = serverSide ? serverSideKey?.key : null
  const keyStatus = serverSide ? serverSideKey?.status ?? 'missing' : 'idle'
  const serverKeyMissing = keyStatus === 'missing' || keyStatus === 'error'
  const sdkSnippet = getSdkSnippet(
    sdkLang,
    getSnippetKey({ environmentKey, keyType: sdkLang.keyType, serverKey }),
    featureName,
  )
  const wireLoading = loading || keyStatus === 'loading'
  const installCode =
    sdkSnippet.installYarn && installPm === 'yarn'
      ? sdkSnippet.installYarn
      : sdkSnippet.install

  const selectSdk = (lang: SdkLang) => {
    if (lang.label === sdkLang.label) return
    setSdkLang(lang)
    if (lang.keyType === 'server') serverSideKey?.request()
    onSelectSdk?.(lang)
  }

  return (
    <>
      <SdkPicker selected={sdkLang} onSelect={selectSdk} />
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
            headerLeft={
              sdkSnippet.installYarn ? (
                <div className='d-inline-flex rounded-md overflow-hidden border'>
                  {PACKAGE_MANAGERS.map((pm) => (
                    <button
                      key={pm}
                      type='button'
                      aria-pressed={installPm === pm}
                      className={classNames(
                        'connect-your-code__pm-opt cursor-pointer',
                        {
                          'connect-your-code__pm-opt--active': installPm === pm,
                        },
                      )}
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
            {directApi
              ? 'Request your flags'
              : 'Wire it in & take instant control of what users see'}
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
          copyLabel='Copy code snippet'
        />
        {keyStatus !== 'loading' && !serverKeyMissing && (
          <KeyNote keyType={sdkLang.keyType} />
        )}
      </div>
    </>
  )
}

export default ConnectYourCodePanel
