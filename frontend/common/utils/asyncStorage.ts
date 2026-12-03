import { storageGet, storageRemove, storageSet } from 'common/safeLocalStorage'

// The promise-based storage API the app took from react-native's polyfill,
// on top of localStorage.
const AsyncStorage = {
  clear: async () => {
    try {
      window.localStorage.clear()
    } catch {
      // Storage can be blocked; there is nothing to clear then.
    }
  },
  getItem: async (key: string) => storageGet(key),
  removeItem: async (key: string) => storageRemove(key),
  setItem: async (key: string, value: string) => storageSet(key, value),
}

export default AsyncStorage
