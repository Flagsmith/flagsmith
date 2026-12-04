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
      // Otherwise replays capture customer data on screen: flag values,
      // segment rules and identities
      privacyConfig: { defaultMaskLevel: 'conservative' },
      sampleRate: 1,
    }),
}

// Returns an update function to call on boot, route change, login and logout.
// The plugin is only added the first time a session should be recorded, so
// sessions that never qualify record nothing.
export const createSessionReplayController = <P extends ReplayPlugin>(
  debugMode: boolean,
  { addPlugin, createPlugin }: ReplayDeps<P>,
) => {
  let plugin: P | undefined
  let recording: boolean | undefined

  const setUpPlugin = () => {
    const added = createPlugin(debugMode)
    plugin = added
    addPlugin(added).then(
      // Setup starts recording when done, so a stop that came in the
      // meantime is applied again
      () => {
        if (!recording) {
          added.stop()
        }
      },
      // A failed setup records nothing, so the next update tries again
      () => {
        plugin = undefined
        recording = undefined
      },
    )
  }

  return (context: ReplayContext) => {
    const shouldRecord = shouldRecordReplay(context)
    if (shouldRecord === recording) {
      return
    }
    recording = shouldRecord
    if (!plugin) {
      if (shouldRecord) {
        setUpPlugin()
      }
      return
    }
    if (shouldRecord) {
      plugin.start()
    } else {
      plugin.stop()
    }
  }
}
