// @ts-ignore promise-polyfill ships without type declarations.
import PromisePolyfill from 'promise-polyfill'
import 'whatwg-fetch'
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
