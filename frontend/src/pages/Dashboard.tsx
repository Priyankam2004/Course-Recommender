import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { TrendingUp, BookOpen, Target, Flame, Star, Bookmark, Route, Trash2 } from 'lucide-react'
import type { RootState, AppDispatch } from '../store'
import { fetchTrending } from '../store/resourceSlice'
import ResourceCard from '../components/ResourceCard'
import type { Resource } from '../store/resourceSlice'
import { api } from '../api/client'

interface SavedPath {
  _id: string
  title: string
  topic: string
  duration: string
  weeks: Array<{
    week: number
    tasks: Array<{ done: boolean }>
    projectDone?: boolean
    project?: string
  }>
  createdAt: string
}

export default function Dashboard() {
  const dispatch = useDispatch<AppDispatch>()
  const navigate = useNavigate()
  const { user } = useSelector((s: RootState) => s.auth)
  const { trending, loading } = useSelector((s: RootState) => s.resources)
  const [gamification, setGamification] = useState<any>(null)
  const [learningPaths, setLearningPaths] = useState<SavedPath[]>([])
  const [pathsLoading, setPathsLoading] = useState(true)

  useEffect(() => {
    dispatch(fetchTrending())
    api.get('/api/gamification/stats').then(r => setGamification(r.data)).catch(() => {})
    loadPaths()
  }, [dispatch])

  const loadPaths = async () => {
    setPathsLoading(true)
    try {
      const { data } = await api.get('/api/llm/learning-paths')
      setLearningPaths(data)
    } catch {
      setLearningPaths([])
    }
    setPathsLoading(false)
  }

  const deletePath = async (id: string) => {
    try {
      await api.delete(`/api/llm/learning-path/${id}`)
      setLearningPaths(prev => prev.filter(p => p._id !== id))
    } catch (err) {
      console.error('Failed to delete path:', err)
    }
  }

  const getProgress = (path: SavedPath) => {
    const allTasks = path.weeks.flatMap(w => w.tasks)
    const allProjects = path.weeks.filter(w => w.project)
    const totalItems = allTasks.length + allProjects.length
    const doneItems = allTasks.filter(t => t.done).length + path.weeks.filter(w => w.projectDone).length
    return totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0
  }

  const stats = [
    { icon: Flame, label: 'Day Streak', value: user?.streak || 0, color: 'from-orange-500 to-red-500' },
    { icon: Star, label: 'XP Points', value: user?.xp || 0, color: 'from-violet-500 to-purple-500' },
    { icon: Target, label: 'Level', value: user?.level || 1, color: 'from-cyan-500 to-blue-500' },
    { icon: BookOpen, label: 'Completed', value: user?.completedResources?.length || 0, color: 'from-emerald-500 to-green-500' },
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Welcome header */}
      <div>
        <motion.h1
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="text-2xl font-bold"
        >
          Welcome back, <span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">{user?.name || 'Learner'}</span>
        </motion.h1>
        <p className="text-sm text-muted-foreground mt-1">Here's your learning overview</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] p-4 hover:border-violet-500/20 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center bg-opacity-20`}>
                <stat.icon className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Level progress */}
      {gamification && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium">Level {user?.level || 1} Progress</span>
            <span className="text-xs text-muted-foreground">{user?.xp || 0} / {gamification.nextLevelXp || 100} XP</span>
          </div>
          <div className="h-2 rounded-full bg-white/5 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${(gamification.xpProgress || 0) * 100}%` }}
              transition={{ delay: 0.6, duration: 0.8 }}
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-500"
            />
          </div>
        </motion.div>
      )}

      {/* My Learning Paths */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Route className="w-5 h-5 text-cyan-400" /> My Learning Paths
        </h2>
        {pathsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <motion.div
                key={i}
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.1 }}
                className="h-32 rounded-xl bg-white/[0.02] border border-border/20"
              />
            ))}
          </div>
        ) : learningPaths.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {learningPaths.map((path, i) => (
              <motion.div
                key={path._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => navigate('/learning-path')}
                className="p-4 rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] hover:border-violet-500/30 cursor-pointer transition-all group"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold truncate group-hover:text-violet-300 transition-colors">{path.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{path.topic} · {path.duration || `${path.weeks?.length || 0} weeks`}</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); deletePath(path._id) }}
                    className="p-1.5 rounded-md hover:bg-red-500/10 text-muted-foreground hover:text-red-400 transition-all flex-shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                    <span>Progress</span>
                    <span>{getProgress(path)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 transition-all"
                      style={{ width: `${getProgress(path)}%` }}
                    />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground rounded-xl border border-border/20 bg-white/[0.01]">
            <Route className="w-8 h-8 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No learning paths yet</p>
            <button
              onClick={() => navigate('/learning-path')}
              className="mt-3 text-xs text-violet-400 hover:text-violet-300 transition-colors"
            >
              Generate your first path →
            </button>
          </div>
        )}
      </motion.div>

      {/* Badges */}
      {user?.badges && user.badges.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Star className="w-5 h-5 text-yellow-500" /> Badges
          </h2>
          <div className="flex flex-wrap gap-3">
            {user.badges.map(badge => (
              <div key={badge.id} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border/30 bg-[hsl(240,10%,6%)]">
                <span className="text-xl">{badge.icon}</span>
                <span className="text-sm font-medium">{badge.name}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Saved resources */}
      {user?.savedResources && user.savedResources.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-cyan-400" /> Saved Resources
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(user.savedResources as Resource[]).slice(0, 3).map((r, i) => {
              const rId = String(r._id)
              const isAlsoLiked = user?.likedResources?.some((lr: any) => String(lr._id || lr) === rId)
              return <ResourceCard key={r._id || i} resource={r} index={i} isSaved isLiked={isAlsoLiked} />
            })}
          </div>
        </motion.div>
      )}

      {/* Trending */}
      <div>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-emerald-400" /> Trending Resources
        </h2>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.1 }}
                className="h-64 rounded-xl bg-white/[0.02] border border-border/20"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trending.map((r, i) => {
              const rId = String(r._id)
              const isLiked = user?.likedResources?.some((lr: any) => String(lr._id || lr) === rId)
              const isSaved = user?.savedResources?.some((sr: any) => String(sr._id || sr) === rId)
              return (
                <ResourceCard key={r._id || i} resource={r} index={i} isLiked={isLiked} isSaved={isSaved} />
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
