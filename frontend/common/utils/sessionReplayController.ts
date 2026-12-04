import * as amplitude from '@amplitude/analytics-browser'
import {
  SessionReplayPlugin,
  sessionReplayPlugin,
} from '@amplitude/plugin-session-replay-browser'
import { ReplayContext, shouldRecordReplay } from './sessionReplay'

type ReplayPlugin = { start: () => unknown; stop: () => void }

type ReplayDeps<P extends ReplayPlugin> = {
  createPlugin: (debugMode: boolean) => P
  // Resolves once the plugin's async setup is done.
  addPlugin: (plugin: P) => Promise<void>
}

export const amplitudeReplayDeps: ReplayDeps<SessionReplayPlugin> = {
  addPlugin: (plugin) => amplitude.add(plugin).promise,
  createPlugin: (debugMode) =>
    sessionReplayPlugin({
      debugMode,
      // Replays would otherwise capture customer data on screen (flag values, segment rules, identities)
      privacyConfig: { defaultMaskLevel: 'conservative' },
      sampleRate: 1,
    }),
}

// Returns an update function to call on boot, route change, login and logout.
export const createSessionReplayController = <P extends ReplayPlugin>(
  debugMode: boolean,
  { addPlugin, createPlugin }: ReplayDeps<P>,
) => {
  let plugin: P | undefined
  let recording: boolean | undefined

  return (context: ReplayContext) => {
    const shouldRecord = shouldRecordReplay(context)
    if (shouldRecord === recording) {
      return
    }
    recording = shouldRecord
    if (plugin) {
      if (shouldRecord) {
        plugin.start()
      } else {
        plugin.stop()
      }
      return
    }
    // Added on first need, so sessions that never qualify record nothing.
    if (!shouldRecord) {
      return
    }
    const added = createPlugin(debugMode)
    plugin = added
    // Setup is async and starts recording when done, so a stop() that
    // landed in the meantime is applied again here.
    addPlugin(added).then(
      () => {
        if (!recording) {
          added.stop()
        }
      },
      // A failed setup records nothing, so let the next update try again
      () => {
        plugin = undefined
        recording = undefined
      },
    )
  }
}
