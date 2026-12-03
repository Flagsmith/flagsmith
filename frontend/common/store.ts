import {
  combineReducers,
  configureStore,
  ThunkAction,
  UnknownAction,
} from '@reduxjs/toolkit'
import { setupListeners } from '@reduxjs/toolkit/query'
import {
  FLUSH,
  PAUSE,
  PERSIST,
  persistReducer,
  persistStore,
  PURGE,
  REGISTER,
  REHYDRATE,
} from 'redux-persist'
import storage from 'redux-persist/lib/storage'
import { Persistor } from 'redux-persist/es/types'
import { service } from './service'
import selectedOrganisationReducer from './selectedOrganisationSlice'
import selectedProjectReducer from './selectedProjectSlice'
import accountReducer from './accountSlice'
import configReducer from './configSlice'
import featureListReducer from './featureListSlice'
import lifecycleEnvironmentReducer from './lifecycleEnvironmentSlice'
// END OF IMPORTS
const createStore = () => {
  const reducer = combineReducers({
    [service.reducerPath]: service.reducer,
    account: accountReducer,
    config: configReducer,
    featureList: featureListReducer,
    lifecycleEnvironment: lifecycleEnvironmentReducer,
    selectedOrganisation: selectedOrganisationReducer,
    selectedProject: selectedProjectReducer,
    // END OF REDUCERS
  })

  return configureStore({
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: {
          ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        },
      }).concat(service.middleware),
    // END OF MIDDLEWARE
    // @ts-ignore typescript is confused by the turnary
    reducer: persistReducer(
      {
        key: 'root',
        storage,
        version: 1,
        whitelist: ['user', 'lifecycleEnvironment'],
      },
      reducer,
    ),
  })
}

type StoreType = ReturnType<typeof createStore>
export type AppStore = StoreType
let _store: StoreType
let _persistor: Persistor
export const getPersistor = () => _persistor
export const getStore = function (): StoreType {
  if (_store) return _store
  _store = createStore()
  _persistor = persistStore(_store)
  setupListeners(_store.dispatch)
  return _store
}

export type StoreStateType = ReturnType<StoreType['getState']>
export type AppDispatch = StoreType['dispatch']
export type AppThunk<R = void> = ThunkAction<
  R,
  StoreStateType,
  unknown,
  UnknownAction
>
