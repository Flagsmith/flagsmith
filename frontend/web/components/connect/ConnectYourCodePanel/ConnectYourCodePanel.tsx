import React, { FC, ReactNode, useState } from 'react'
import classNames from 'classnames'
import Chip from 'components/base/Chip'
import { BodyText } from 'components/base/typography'
import CodeCard from 'components/connect/CodeCard'
import SdkList from 'components/connect/SdkList'
import SdkPicker from 'components/connect/SdkPicker'
import StepHeading from 'components/connect/StepHeading'
import { getSdkSnippet } from 'components/connect/sdkSnippets'
import { SDK_LANGS, SdkLang } from 'components/connect/sdkLangs'
import { ServerSideKey } from 'components/connect/hooks/useServerSideKey'
import './ConnectYourCodePanel.scss'

type PackageManager = 'npm' | 'yarn'

const PACKAGE_MANAGERS: PackageManager[] = ['npm', 'yarn']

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
  const serverKey = serverSide ? serverSideKey?.key : null
  const sdkSnippet = getSdkSnippet(
    sdkLang,
    serverKey ?? environmentKey,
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
        <div className='connect-your-code__picker d-flex align-items-start gap-2'>
          {chips && (
            <BodyText
              inline
              size='sm'
              muted
              className='connect-your-code__sdk-label'
            >
              SDK
            </BodyText>
          )}
          <SdkPicker selected={sdkLang} onSelect={selectSdk} plain={chips} />
        </div>
        <div>
          <div className='mb-2'>
            <StepHeading step={1}>Install the SDK</StepHeading>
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
        <div>
          <div className='mb-2'>
            <StepHeading step={2}>
              {chips
                ? 'Initialise it and read your flag'
                : 'Wire it in & take instant control of what users see'}
            </StepHeading>
          </div>
          <CodeCard
            code={sdkSnippet.wire}
            language={sdkSnippet.language}
            onCopy={() => onCopyWire?.(sdkLang.label)}
            loading={wireLoading}
            compact={chips}
            copyLabel='Copy code snippet'
          />
          {(!chips || serverKey) && (
            <BodyText size='sm' muted className='mt-2'>
              {serverKey
                ? 'This uses a server-side key for this environment. Keep it on your server, never in client code.'
                : 'All your keys are in Environment settings → SDK keys. Server SDKs use a server-side key.'}
            </BodyText>
          )}
        </div>
        {extraStep?.(sdkLang)}
      </div>
    </div>
  )
}

export default ConnectYourCodePanel
