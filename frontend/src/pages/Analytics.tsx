import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BarChart3, BookOpen, Clock, Heart, Bookmark, Activity, Loader2, TrendingUp } from 'lucide-react'
import { api } from '../api/client'

interface AnalyticsData {
  topicsExplored: Array<{ name: string; count: number }>
  dailyActivity: Array<{ date: string; count: number }>
  totalInteractions: number
  completedResources: number
  learningHours: number
  savedCount: number
  likedCount: number
}

export default function Analytics() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const { data } = await api.get('/api/users/analytics')
        setData(data)
      } catch (err) {
        console.error('Failed to fetch analytics:', err)
      }
      setLoading(false)
    }
    fetchAnalytics()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-30" />
        <p className="text-lg font-medium">Unable to load analytics</p>
      </div>
    )
  }

  const stats = [
    { icon: Activity, label: 'Total Interactions', value: data.totalInteractions, color: 'from-violet-500 to-purple-500' },
    { icon: BookOpen, label: 'Completed', value: data.completedResources, color: 'from-emerald-500 to-green-500' },
    { icon: Clock, label: 'Learning Hours', value: data.learningHours, color: 'from-cyan-500 to-blue-500' },
    { icon: Bookmark, label: 'Saved Resources', value: data.savedCount, color: 'from-amber-500 to-orange-500' },
    { icon: Heart, label: 'Liked Resources', value: data.likedCount, color: 'from-pink-500 to-rose-500' },
  ]

  const maxTopicCount = Math.max(1, ...data.topicsExplored.map(t => t.count))
  const maxDailyCount = Math.max(1, ...data.dailyActivity.map(d => d.count))

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-violet-400" /> Learning Analytics
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Track your learning progress and activity patterns</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] p-4 hover:border-violet-500/20 transition-all"
          >
            <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center mb-3`}>
              <stat.icon className="w-4 h-4 text-white" />
            </div>
            <div className="text-2xl font-bold">{stat.value}</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">{stat.label}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Topics Explored */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] p-5"
        >
          <h2 className="text-sm font-semibold flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-emerald-400" /> Topics Explored
          </h2>
          {data.topicsExplored.length > 0 ? (
            <div className="space-y-3">
              {data.topicsExplored.sort((a, b) => b.count - a.count).map((topic, i) => (
                <div key={topic.name} className="flex items-center gap-3">
                  <span className="text-xs font-medium w-28 truncate text-muted-foreground">{topic.name}</span>
                  <div className="flex-1 h-5 rounded-md bg-white/5 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(topic.count / maxTopicCount) * 100}%` }}
                      transition={{ delay: 0.5 + i * 0.05, duration: 0.5 }}
                      className="h-full rounded-md bg-gradient-to-r from-violet-500/60 to-cyan-500/60"
                    />
                  </div>
                  <span className="text-xs font-semibold w-8 text-right">{topic.count}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No topics explored yet. Start browsing resources!
            </div>
          )}
        </motion.div>

        {/* Daily Activity (Last 7 Days) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] p-5"
        >
          <h2 className="text-sm font-semibold flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-cyan-400" /> Daily Activity (Last 7 Days)
          </h2>
          {data.dailyActivity.length > 0 ? (
            <div className="flex items-end justify-between gap-2 h-36">
              {data.dailyActivity.map((day, i) => (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[10px] font-semibold text-muted-foreground">{day.count}</span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${maxDailyCount > 0 ? Math.max(8, (day.count / maxDailyCount) * 100) : 8}%` }}
                    transition={{ delay: 0.6 + i * 0.05, duration: 0.5 }}
                    className={`w-full rounded-t-md ${day.count > 0 ? 'bg-gradient-to-t from-violet-500/50 to-cyan-500/50' : 'bg-white/5'}`}
                    style={{ minHeight: '4px' }}
                  />
                  <span className="text-[9px] text-muted-foreground">
                    {new Date(day.date).toLocaleDateString([], { weekday: 'short' })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No activity data yet. Start interacting with resources!
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )
}
