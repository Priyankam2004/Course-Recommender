import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit'
import { api } from '../api/client'

export interface Resource {
  _id?: string
  title: string
  description: string
  url: string
  source: 'github' | 'youtube'
  topic: string
  tags: string[]
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  popularity: number
  qualityScore: number
  likes: number
  saves: number
  views: number
  author: string
  duration?: string
  stars?: number
  thumbnail?: string
  semantic_score?: number
  cf_score?: number
  final_score?: number
  index?: number
}

interface ResourceState {
  recommendations: Resource[]
  trending: Resource[]
  searchResults: Resource[]
  topics: Array<{ name: string; count: number }>
  loading: boolean
  searchLoading: boolean
  error: string | null
}

const initialState: ResourceState = {
  recommendations: [],
  trending: [],
  searchResults: [],
  topics: [],
  loading: false,
  searchLoading: false,
  error: null,
}

export const fetchTrending = createAsyncThunk('resources/trending', async () => {
  const { data } = await api.get('/api/resources/trending')
  return data
})

export const fetchTopics = createAsyncThunk('resources/topics', async () => {
  const { data } = await api.get('/api/resources/topics')
  return data
})

export const searchResources = createAsyncThunk('resources/search', async (params: { query?: string; topic?: string; source?: string; difficulty?: string }) => {
  const { data } = await api.get('/api/resources', { params })
  return data
})

export const fetchRecommendations = createAsyncThunk('resources/recommendations', async (params: { query: string; topic?: string }) => {
  const { data } = await api.get('/api/resources/recommendations', { params })
  return data
})

const resourceSlice = createSlice({
  name: 'resources',
  initialState,
  reducers: {
    clearSearch: (state) => { state.searchResults = []; state.searchLoading = false },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTrending.pending, (state) => { state.loading = true })
      .addCase(fetchTrending.fulfilled, (state, action: PayloadAction<any>) => {
        state.loading = false
        state.trending = action.payload
      })
      .addCase(fetchTopics.fulfilled, (state, action: PayloadAction<any>) => {
        state.topics = action.payload
      })
      .addCase(searchResources.pending, (state) => { state.searchLoading = true })
      .addCase(searchResources.fulfilled, (state, action: PayloadAction<any>) => {
        state.searchLoading = false
        state.searchResults = action.payload.resources || action.payload
      })
      .addCase(fetchRecommendations.pending, (state) => { state.loading = true })
      .addCase(fetchRecommendations.fulfilled, (state, action: PayloadAction<any>) => {
        state.loading = false
        state.recommendations = action.payload.resources || action.payload
      })
  },
})

export const { clearSearch } = resourceSlice.actions
export default resourceSlice.reducer
