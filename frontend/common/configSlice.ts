import { createSlice } from '@reduxjs/toolkit'

type ConfigState = {
  error: boolean
  // Bumped whenever the flags change, so views reading them re-render.
  flagsVersion: number
  isLoading: boolean
}

const initialState: ConfigState = {
  error: false,
  flagsVersion: 0,
  isLoading: true,
}

const configSlice = createSlice({
  initialState,
  name: 'config',
  reducers: {
    flagsChanged(state) {
      state.isLoading = false
      state.flagsVersion += 1
    },
    flagsFailed(state) {
      state.isLoading = false
      state.error = true
    },
  },
})

export const { flagsChanged, flagsFailed } = configSlice.actions
export default configSlice.reducer
