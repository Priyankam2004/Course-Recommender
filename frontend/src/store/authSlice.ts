import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit'
import { api } from '../api/client'

interface User {
  id: string
  name: string
  email: string
  interests: string[]
  xp: number
  level: number
  streak: number
  badges: Array<{ id: string; name: string; icon: string; earnedAt: string }>
  avatar: string
  skills: Array<{ name: string; level: number }>
  learningHours: number
  savedResources: any[]
  likedResources: any[]
  completedResources: string[]
}

interface AuthState {
  user: User | null
  token: string | null
  loading: boolean
  error: string | null
}

const initialState: AuthState = {
  user: null,
  token: localStorage.getItem('recmind_token'),
  loading: false,
  error: null,
}

export const login = createAsyncThunk('auth/login', async (credentials: { email: string; password: string }, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/api/auth/login', credentials)
    localStorage.setItem('recmind_token', data.token)
    return data
  } catch (err: any) {
    return rejectWithValue(err.response?.data?.error || 'Login failed')
  }
})

export const register = createAsyncThunk('auth/register', async (userData: { name: string; email: string; password: string; interests: string[] }, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/api/auth/register', userData)
    localStorage.setItem('recmind_token', data.token)
    return data
  } catch (err: any) {
    return rejectWithValue(err.response?.data?.error || 'Registration failed')
  }
})

export const fetchUser = createAsyncThunk('auth/fetchUser', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/api/auth/me')
    return data
  } catch (err: any) {
    return rejectWithValue(err.response?.data?.error || 'Auth check failed')
  }
})

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null
      state.token = null
      localStorage.removeItem('recmind_token')
    },
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => { state.loading = true; state.error = null })
      .addCase(login.fulfilled, (state, action: PayloadAction<any>) => {
        state.loading = false
        state.token = action.payload.token
        state.user = action.payload.user
      })
      .addCase(login.rejected, (state, action) => { state.loading = false; state.error = action.payload as string })
      .addCase(register.pending, (state) => { state.loading = true; state.error = null })
      .addCase(register.fulfilled, (state, action: PayloadAction<any>) => {
        state.loading = false
        state.token = action.payload.token
        state.user = action.payload.user
      })
      .addCase(register.rejected, (state, action) => { state.loading = false; state.error = action.payload as string })
      .addCase(fetchUser.fulfilled, (state, action: PayloadAction<any>) => {
        state.user = action.payload
      })
      .addCase(fetchUser.rejected, (state) => {
        state.user = null
        state.token = null
        localStorage.removeItem('recmind_token')
      })
  },
})

export const { logout, clearError } = authSlice.actions
export default authSlice.reducer
