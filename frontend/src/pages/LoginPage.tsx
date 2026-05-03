import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Zap, Eye, EyeOff } from 'lucide-react'
import type { RootState, AppDispatch } from '../store'
import { login, register, clearError } from '../store/authSlice'

const TOPICS = ['Python', 'JavaScript', 'React', 'Machine Learning', 'Web Development', 'DevOps', 'Data Science', 'System Design']

export default function LoginPage() {
  const location = useLocation()
  const isRegister = location.pathname === '/register'
  const [mode, setMode] = useState<'login' | 'register'>(isRegister ? 'register' : 'login')
  const [showPassword, setShowPassword] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '', interests: [] as string[] })
  const dispatch = useDispatch<AppDispatch>()
  const navigate = useNavigate()
  const { loading, error } = useSelector((s: RootState) => s.auth)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    dispatch(clearError())
    const action = mode === 'login'
      ? await dispatch(login({ email: form.email, password: form.password }))
      : await dispatch(register({ name: form.name, email: form.email, password: form.password, interests: form.interests }))
    if (action.meta.requestStatus === 'fulfilled') navigate('/dashboard')
  }

  const toggleInterest = (topic: string) => {
    setForm(f => ({
      ...f,
      interests: f.interests.includes(topic)
        ? f.interests.filter(t => t !== topic)
        : [...f.interests, topic]
    }))
  }

  return (
    <div className="dark min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background gradients */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[400px] h-[400px] rounded-full bg-violet-500/10 blur-[100px]" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[400px] h-[400px] rounded-full bg-cyan-500/10 blur-[100px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md"
      >
        <div className="rounded-2xl border border-border/30 bg-[hsl(240,10%,5%)] p-8">
          {/* Logo */}
          <div className="flex items-center justify-center gap-2 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="text-2xl font-bold bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">
              RecMind
            </span>
          </div>

          <h2 className="text-xl font-semibold text-center mb-1">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="text-sm text-muted-foreground text-center mb-6">
            {mode === 'login' ? 'Sign in to continue your learning journey' : 'Start discovering personalized resources'}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-lg bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all"
                  placeholder="Your name"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-lg bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-lg bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all pr-10"
                  placeholder="••••••••"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-2 block">Interests (select topics)</label>
                <div className="flex flex-wrap gap-2">
                  {TOPICS.map(topic => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleInterest(topic)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border
                        ${form.interests.includes(topic)
                          ? 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                          : 'bg-white/5 text-muted-foreground border-border/30 hover:border-border/60'}`}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg text-sm font-semibold bg-gradient-to-r from-violet-600 to-cyan-600 text-white hover:from-violet-500 hover:to-cyan-500 transition-all shadow-lg shadow-violet-500/25 disabled:opacity-50"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); dispatch(clearError()) }}
              className="text-violet-400 hover:text-violet-300 font-medium transition-colors"
            >
              {mode === 'login' ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
