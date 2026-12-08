import React, { FC, useState } from 'react'
import classNames from 'classnames'
import Chip from 'components/base/Chip'
import CodeCard from './CodeCard'
import SdkPicker from './SdkPicker'
import { getSdkSnippet } from './sdkSnippets'
import { SDK_LANGS, SdkLang } from './sdkLangs'

type PackageManager = 'npm' | 'yarn'

const PACKAGE_MANAGERS: PackageManager[] = ['npm', 'yarn']

// The chosen SDK as an accent badge (logo + label), matching the picker's
// selected chip - the code card labels its language with this.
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
}

// "Connect your code" tab: pick an SDK, then copy the install + wire snippets,
// pre-filled with the real env key and flag this onboarding created. The copy
// actions feed the verify checklist.
const ConnectYourCodePanel: FC<ConnectYourCodePanelProps> = ({
  environmentKey,
  featureName,
  loading,
  onCopyInstall,
  onCopyWire,
  onSelectSdk,
}) => {
  const [sdkLang, setSdkLang] = useState<SdkLang>(SDK_LANGS[0])
  const [installPm, setInstallPm] = useState<PackageManager>('npm')

  const sdkSnippet = getSdkSnippet(sdkLang, environmentKey, featureName)
  const installCode =
    sdkSnippet.installYarn && installPm === 'yarn'
      ? sdkSnippet.installYarn
      : sdkSnippet.install

  return (
    <>
      <SdkPicker
        selected={sdkLang}
        onSelect={(lang) => {
          if (lang.label === sdkLang.label) return
          setSdkLang(lang)
          onSelectSdk?.(lang.label)
        }}
      />
      <div>
        <div className='onboarding-connect__step-head d-flex align-items-center gap-2 mb-2'>
          <span className='onboarding-connect__step-num'>1</span>
          <span className='text-default font-weight-semibold'>
            Install the SDK
          </span>
        </div>
        <CodeCard
          code={installCode}
          language='bash'
          onCopy={() => onCopyInstall?.(sdkLang.label)}
          copyLabel='Copy install command'
          headerLeft={
            sdkSnippet.installYarn ? (
              <div className='onboarding-connect__pm d-inline-flex'>
                {PACKAGE_MANAGERS.map((pm) => (
                  <button
                    key={pm}
                    type='button'
                    className={classNames('onboarding-connect__pm-opt', {
                      'onboarding-connect__pm-opt--active': installPm === pm,
                    })}
                    onClick={() => setInstallPm(pm)}
                  >
                    {pm}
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
        <div className='onboarding-connect__step-head d-flex align-items-center gap-2 mb-2'>
          <span className='onboarding-connect__step-num'>2</span>
          <span className='text-default font-weight-semibold'>
            Wire it in &amp; take instant control of what users see
          </span>
        </div>
        <CodeCard
          code={sdkSnippet.wire}
          language={sdkSnippet.language}
          onCopy={() => onCopyWire?.(sdkLang.label)}
          loading={loading}
          copyLabel='Copy code snippet'
          headerLeft={<SdkBadge lang={sdkLang} />}
        />
      </div>
    </>
  )
}

export default ConnectYourCodePanel
