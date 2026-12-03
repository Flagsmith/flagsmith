import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { FeatureState, ProjectFlag } from './types/responses'

export type FeatureSavedPayload = {
  changeRequest?: boolean
  createdFlag?: string
  error?: unknown
  isCreate?: boolean
  updatedChangeRequest?: { id: number }
}

export type FeatureListState = {
  environmentId: string | undefined
  projectId: number | undefined
  features: ProjectFlag[] | null
  environmentFlags: Record<number, FeatureState> | undefined
  isSaving: boolean
  error: unknown
  // Counters let views react to each save or failure, as the store's
  // events did.
  savedCount: number
  lastSaved: FeatureSavedPayload | null
  errorCount: number
}

const initialState: FeatureListState = {
  environmentFlags: undefined,
  environmentId: undefined,
  error: null,
  errorCount: 0,
  features: null,
  isSaving: false,
  lastSaved: null,
  projectId: undefined,
  savedCount: 0,
}

const featureListSlice = createSlice({
  initialState,
  name: 'featureList',
  reducers: {
    environmentFlagSaved(
      state,
      action: PayloadAction<{ featureId: number; featureState: FeatureState }>,
    ) {
      if (state.environmentFlags) {
        state.environmentFlags[action.payload.featureId] =
          action.payload.featureState
      }
    },
    featureListLoaded(
      state,
      action: PayloadAction<{
        environmentId: string
        projectId: number
        features: ProjectFlag[]
        environmentFlags: Record<number, FeatureState>
      }>,
    ) {
      state.environmentId = action.payload.environmentId
      state.projectId = action.payload.projectId
      state.features = action.payload.features
      state.environmentFlags = action.payload.environmentFlags
    },
    featureSaveErrorCleared(state) {
      state.error = null
    },
    featureSaveFailed(state, action: PayloadAction<unknown>) {
      state.isSaving = false
      state.error = action.payload
      state.errorCount += 1
    },
    featureSaveStarted(state) {
      state.isSaving = true
      state.error = null
    },
    featureSaved(state, action: PayloadAction<FeatureSavedPayload>) {
      state.isSaving = false
      state.lastSaved = action.payload
      state.savedCount += 1
    },
    projectFlagSaved(state, action: PayloadAction<ProjectFlag>) {
      if (!state.features) return
      const index = state.features.findIndex((f) => f.id === action.payload.id)
      if (index !== -1) state.features[index] = action.payload
    },
  },
})

export const {
  environmentFlagSaved,
  featureListLoaded,
  featureSaveErrorCleared,
  featureSaveFailed,
  featureSaveStarted,
  featureSaved,
  projectFlagSaved,
} = featureListSlice.actions
export default featureListSlice.reducer
