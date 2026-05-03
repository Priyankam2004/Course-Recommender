import { configureStore } from '@reduxjs/toolkit'
import authReducer from './authSlice'
import resourceReducer from './resourceSlice'
import chatReducer from './chatSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    resources: resourceReducer,
    chat: chatReducer,
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
