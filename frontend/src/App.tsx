import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import type { RootState, AppDispatch } from './store'
import { fetchUser } from './store/authSlice'
import Layout from './components/layout/Layout'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import Dashboard from './pages/Dashboard'
import TopicExplorer from './pages/TopicExplorer'
import RecommendationPage from './pages/RecommendationPage'
import LearningPath from './pages/LearningPath'
import AIAssistant from './pages/AIAssistant'
import Profile from './pages/Profile'
import Analytics from './pages/Analytics'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token } = useSelector((s: RootState) => s.auth)
  return token ? <>{children}</> : <Navigate to="/login" />
}

export default function App() {
  const dispatch = useDispatch<AppDispatch>()
  const { token } = useSelector((s: RootState) => s.auth)

  useEffect(() => {
    if (token) dispatch(fetchUser())
  }, [token, dispatch])

  return (
    <BrowserRouter>
      <div className="dark min-h-screen bg-background text-foreground">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<LoginPage />} />
          <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/explore" element={<TopicExplorer />} />
            <Route path="/recommendations" element={<RecommendationPage />} />
            <Route path="/learning-path" element={<LearningPath />} />
            <Route path="/assistant" element={<AIAssistant />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/analytics" element={<Analytics />} />
          </Route>
        </Routes>
      </div>
    </BrowserRouter>
  )
}
