// @ts-ignore jquery ships without type declarations here.
import $ from 'jquery'
// @ts-ignore promise-polyfill ships without type declarations.
import PromisePolyfill from 'promise-polyfill'
import 'whatwg-fetch'
import {
  AppState,
  AsyncStorage,
  Clipboard,
  NetInfo,
  // @ts-ignore polyfill-react-native ships without type declarations.
} from 'polyfill-react-native'
import Switch from 'components/Switch'

Object.assign(window, { $, jQuery: $ })
// Set E2E flag - check window.E2E first (set by Playwright via addInitScript or injected <script>)
window.E2E = (typeof window !== 'undefined' && window.E2E) || false

Object.assign(window, { AppState, AsyncStorage, Clipboard, NetInfo, Switch })

// To add to window
if (!window.Promise) {
  window.Promise = PromisePolyfill
}

// Object Assign
if (typeof Object.assign !== 'function') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Object.assign = function (target: any, ...sources: any[]) {
    if (target == null) {
      // TypeError if undefined or null
      throw new TypeError('Cannot convert undefined or null to object')
    }

    const to = Object(target)

    for (const nextSource of sources) {
      if (nextSource != null) {
        // Skip over if undefined or null
        for (const nextKey in nextSource) {
          // Avoid bugs when hasOwnProperty is shadowed
          if (Object.prototype.hasOwnProperty.call(nextSource, nextKey)) {
            to[nextKey] = nextSource[nextKey]
          }
        }
      }
    }
    return to
  }
}
