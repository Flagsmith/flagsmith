import { createSlice, PayloadAction } from '@reduxjs/toolkit'

type SelectedProjectState = {
  id: number | undefined
}

const initialState: SelectedProjectState = {
  id: undefined,
}

const selectedProjectSlice = createSlice({
  initialState,
  name: 'selectedProject',
  reducers: {
    setSelectedProjectId(state, action: PayloadAction<number | undefined>) {
      state.id = action.payload
    },
  },
})

export const { setSelectedProjectId } = selectedProjectSlice.actions
export default selectedProjectSlice.reducer
