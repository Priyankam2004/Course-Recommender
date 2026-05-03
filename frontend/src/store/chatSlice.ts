import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit'
import { api } from '../api/client'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
}

interface ChatState {
  messages: Message[]
  loading: boolean
}

const initialState: ChatState = {
  messages: [],
  loading: false,
}

export const sendMessage = createAsyncThunk('chat/send', async (message: string, { getState }) => {
  const state = getState() as { chat: ChatState }
  // Only send previous messages as history (excluding the current one which was just added)
  const history = state.chat.messages
    .slice(0, -1)
    .map(m => ({ role: m.role, content: m.content }))

  const { data } = await api.post('/api/llm/chat', { message, history })
  return data.response
})

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    addUserMessage: (state, action: PayloadAction<string>) => {
      state.messages.push({
        id: Date.now().toString(),
        role: 'user',
        content: action.payload,
        timestamp: Date.now(),
      })
    },
    clearChat: (state) => { state.messages = [] },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendMessage.pending, (state) => { state.loading = true })
      .addCase(sendMessage.fulfilled, (state, action: PayloadAction<string>) => {
        state.loading = false
        state.messages.push({
          id: Date.now().toString(),
          role: 'assistant',
          content: action.payload,
          timestamp: Date.now(),
        })
      })
      .addCase(sendMessage.rejected, (state) => {
        state.loading = false
        state.messages.push({
          id: Date.now().toString(),
          role: 'assistant',
          content: 'Sorry, I had trouble processing that. Please try again.',
          timestamp: Date.now(),
        })
      })
  },
})

export const { addUserMessage, clearChat } = chatSlice.actions
export default chatSlice.reducer
