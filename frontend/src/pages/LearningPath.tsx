import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Route, Sparkles, Loader2, Save, Trash2, CheckCircle2, Circle, Clock,
  ChevronRight, ChevronDown, BookOpen, Github, Youtube, FileText, Search, Rocket
} from 'lucide-react'
import { api } from '../api/client'

interface Task {
  text: string
  done: boolean
}

interface WeekResource {
  type: 'youtube' | 'github' | 'article'
  query: string
}

interface Week {
  week: number
  focus: string
  concepts: string[]
  tasks: Task[]
  project: string
  projectDone?: boolean
  resources: WeekResource[]
}

interface PathData {
  _id?: string
  title: string
  duration: string
  topic?: string
  weeks: Week[]
  createdAt?: string
}

export default function LearningPath() {
  const [topic, setTopic] = useState('')
  const [level, setLevel] = useState('Beginner')
  const [goals, setGoals] = useState('')
  const [duration, setDuration] = useState('')
  const [pathData, setPathData] = useState<PathData | null>(null)
  const [loading, setLoading] = useState(false)
  const [generated, setGenerated] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedPaths, setSavedPaths] = useState<PathData[]>([])
  const [loadingPaths, setLoadingPaths] = useState(true)
  const [currentSavedId, setCurrentSavedId] = useState<string | null>(null)
  const [showSaved, setShowSaved] = useState(true)
  const [expandedWeeks, setExpandedWeeks] = useState<Set<number>>(new Set([1]))

  useEffect(() => {
    loadSavedPaths()
  }, [])

  const loadSavedPaths = async () => {
    setLoadingPaths(true)
    try {
      const { data } = await api.get('/api/llm/learning-paths')
      setSavedPaths(data)
    } catch {
      setSavedPaths([])
    }
    setLoadingPaths(false)
  }

  const generatePath = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!topic.trim()) return
    setLoading(true)
    setCurrentSavedId(null)

    try {
      const { data } = await api.post('/api/llm/learning-path', {
        topic,
        currentLevel: level,
        goals,
        duration,
      })
      setPathData(data)
      setGenerated(true)
      setExpandedWeeks(new Set([1]))
    } catch (err) {
      console.error('Failed to generate path:', err)
    }
    setLoading(false)
  }

  const loadSavedPath = (path: PathData) => {
    setPathData(path)
    setTopic(path.topic || '')
    setGenerated(true)
    setCurrentSavedId(path._id || null)
    setExpandedWeeks(new Set([path.weeks?.[0]?.week || 1]))
  }

  const savePath = async () => {
    if (!pathData) return
    setSaving(true)
    try {
      const { data } = await api.post('/api/llm/learning-path/save', {
        title: pathData.title,
        duration: pathData.duration,
        topic,
        currentLevel: level,
        goals,
        weeks: pathData.weeks,
      })
      setCurrentSavedId(data._id)
      await loadSavedPaths()
    } catch (err) {
      console.error('Failed to save path:', err)
    }
    setSaving(false)
  }

  const deletePath = async (id: string) => {
    try {
      await api.delete(`/api/llm/learning-path/${id}`)
      if (currentSavedId === id) {
        setCurrentSavedId(null)
        setGenerated(false)
        setPathData(null)
      }
      await loadSavedPaths()
    } catch (err) {
      console.error('Failed to delete path:', err)
    }
  }

  const toggleTask = async (weekNum: number, taskIndex: number, done: boolean) => {
    if (!currentSavedId) return
    try {
      const { data } = await api.put(`/api/llm/learning-path/${currentSavedId}/week/${weekNum}`, {
        taskIndex,
        done,
      })
      setPathData(data)
    } catch (err) {
      console.error('Failed to update task:', err)
    }
  }

  const toggleProject = async (weekNum: number, projectDone: boolean) => {
    if (!currentSavedId) return
    try {
      const { data } = await api.put(`/api/llm/learning-path/${currentSavedId}/week/${weekNum}`, {
        projectDone,
      })
      setPathData(data)
    } catch (err) {
      console.error('Failed to update project:', err)
    }
  }

  const toggleWeek = (weekNum: number) => {
    setExpandedWeeks(prev => {
      const next = new Set(prev)
      if (next.has(weekNum)) next.delete(weekNum)
      else next.add(weekNum)
      return next
    })
  }

  const getWeekProgress = (week: Week) => {
    const totalItems = week.tasks.length + (week.project ? 1 : 0)
    const doneItems = week.tasks.filter(t => t.done).length + (week.projectDone ? 1 : 0)
    return totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0
  }

  const getOverallProgress = (path: PathData) => {
    const allTasks = path.weeks.flatMap(w => w.tasks)
    const allProjects = path.weeks.filter(w => w.project)
    const totalItems = allTasks.length + allProjects.length
    const doneItems = allTasks.filter(t => t.done).length + path.weeks.filter(w => w.projectDone).length
    return totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0
  }

  const resourceIcon = (type: string) => {
    switch (type) {
      case 'youtube': return <Youtube className="w-3.5 h-3.5 text-red-400" />
      case 'github': return <Github className="w-3.5 h-3.5 text-white" />
      default: return <FileText className="w-3.5 h-3.5 text-blue-400" />
    }
  }

  const searchUrl = (query: string, type: string) => {
    if (type === 'youtube') return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
    if (type === 'github') return `https://github.com/search?q=${encodeURIComponent(query)}`
    return `https://www.google.com/search?q=${encodeURIComponent(query)}`
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Route className="w-6 h-6 text-cyan-400" /> Learning Path Generator
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Generate practical, week-by-week learning roadmaps with real resources</p>
      </div>

      {/* Saved Paths */}
      {savedPaths.length > 0 && (
        <div>
          <button
            onClick={() => setShowSaved(!showSaved)}
            className="flex items-center gap-2 text-sm font-semibold mb-3 hover:text-violet-300 transition-colors"
          >
            {showSaved ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            My Saved Paths ({savedPaths.length})
          </button>
          {showSaved && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {savedPaths.map(path => (
                <motion.div
                  key={path._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-4 rounded-xl border cursor-pointer transition-all hover:border-violet-500/30 ${currentSavedId === path._id ? 'border-violet-500/50 bg-violet-500/5' : 'border-border/30 bg-[hsl(240,10%,6%)]'}`}
                  onClick={() => loadSavedPath(path)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold truncate">{path.title}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">{path.duration} · {path.weeks?.length || 0} weeks</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); deletePath(path._id!) }}
                      className="p-1.5 rounded-md hover:bg-red-500/10 text-muted-foreground hover:text-red-400 transition-all flex-shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                      <span>Progress</span>
                      <span>{getOverallProgress(path)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 transition-all"
                        style={{ width: `${getOverallProgress(path)}%` }}
                      />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Form */}
      <form onSubmit={generatePath} className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={topic}
          onChange={e => setTopic(e.target.value)}
          placeholder="Topic (e.g., 'React.js', 'Machine Learning')"
          className="flex-1 px-4 py-3 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all"
          required
        />
        <select
          value={level}
          onChange={e => setLevel(e.target.value)}
          className="px-4 py-3 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none transition-all sm:w-44"
        >
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
        </select>
        <input
          type="text"
          value={goals}
          onChange={e => setGoals(e.target.value)}
          placeholder="Goal (optional)"
          className="px-4 py-3 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all sm:w-48"
        />
        <input
          type="text"
          value={duration}
          onChange={e => setDuration(e.target.value)}
          placeholder="Duration (e.g. 4 weeks) (optional)"
          className="px-4 py-3 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all sm:w-48"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-violet-600 to-cyan-600 text-white hover:from-violet-500 hover:to-cyan-500 transition-all shadow-lg shadow-violet-500/20 disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Generate
        </button>
      </form>

      {/* Save / Delete buttons */}
      {generated && pathData && (
        <div className="flex items-center gap-3">
          {!currentSavedId && (
            <button
              onClick={savePath}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 transition-all disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Path
            </button>
          )}
          {currentSavedId && (
            <>
              <span className="text-xs text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Saved
              </span>
              <button
                onClick={() => deletePath(currentSavedId)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 transition-all"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </>
          )}
        </div>
      )}

      {/* Path Title + Overview */}
      {generated && pathData && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-border/30 bg-gradient-to-r from-violet-500/5 to-cyan-500/5 p-5"
        >
          <h2 className="text-lg font-bold">{pathData.title}</h2>
          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {pathData.duration}</span>
            <span className="flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> {pathData.weeks.length} weeks</span>
            <span className="flex items-center gap-1"><Rocket className="w-3.5 h-3.5" /> {pathData.weeks.filter(w => w.project).length} projects</span>
          </div>
          {currentSavedId && (
            <div className="mt-3">
              <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                <span>Overall Progress</span>
                <span>{getOverallProgress(pathData)}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 transition-all"
                  style={{ width: `${getOverallProgress(pathData)}%` }}
                />
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* Weeks */}
      {generated && pathData && (
        <div className="space-y-3">
          {pathData.weeks.map((week, wi) => (
            <motion.div
              key={week.week}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: wi * 0.05 }}
              className="rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] overflow-hidden"
            >
              {/* Week Header */}
              <button
                onClick={() => toggleWeek(week.week)}
                className="w-full flex items-center justify-between p-4 hover:bg-white/[0.02] transition-all text-left"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold ${
                    getWeekProgress(week) === 100
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : getWeekProgress(week) > 0
                        ? 'bg-violet-500/20 text-violet-400'
                        : 'bg-white/5 text-muted-foreground'
                  }`}>
                    W{week.week}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">{week.focus}</h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {week.concepts.slice(0, 3).join(' · ')}{week.concepts.length > 3 ? ` +${week.concepts.length - 3}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {currentSavedId && (
                    <span className="text-[10px] text-muted-foreground">{getWeekProgress(week)}%</span>
                  )}
                  {expandedWeeks.has(week.week)
                    ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    : <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  }
                </div>
              </button>

              {/* Week Content */}
              {expandedWeeks.has(week.week) && (
                <div className="px-4 pb-4 space-y-4 border-t border-border/20 pt-4">
                  {/* Concepts */}
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Concepts</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {week.concepts.map((concept, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-md bg-violet-500/10 text-violet-300 text-[11px] border border-violet-500/15">
                          {concept}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Tasks */}
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                      Tasks ({week.tasks.filter(t => t.done).length}/{week.tasks.length})
                    </h4>
                    <div className="space-y-1.5">
                      {week.tasks.map((task, ti) => (
                        <button
                          key={ti}
                          onClick={() => currentSavedId && toggleTask(week.week, ti, !task.done)}
                          className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg border transition-all text-left text-sm ${
                            task.done
                              ? 'bg-emerald-500/5 border-emerald-500/15 text-muted-foreground'
                              : 'bg-white/[0.02] border-border/15 hover:border-border/30'
                          } ${!currentSavedId ? 'cursor-default' : 'cursor-pointer'}`}
                        >
                          {task.done
                            ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                            : <Circle className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                          }
                          <span className={task.done ? 'line-through' : ''}>{task.text}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Project */}
                  {week.project && (
                    <div>
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">🚀 Project</h4>
                      <button
                        onClick={() => currentSavedId && toggleProject(week.week, !week.projectDone)}
                        className={`w-full flex items-start gap-2.5 p-3 rounded-lg border transition-all text-left ${
                          week.projectDone
                            ? 'bg-emerald-500/5 border-emerald-500/20'
                            : 'bg-amber-500/5 border-amber-500/15 hover:border-amber-500/30'
                        } ${!currentSavedId ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        {week.projectDone
                          ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                          : <Rocket className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                        }
                        <span className={`text-sm font-medium ${week.projectDone ? 'line-through text-muted-foreground' : ''}`}>
                          {week.project}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Resources */}
                  {week.resources && week.resources.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Resources</h4>
                      <div className="space-y-1.5">
                        {week.resources.map((res, ri) => (
                          <a
                            key={ri}
                            href={searchUrl(res.query, res.type)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white/[0.02] border border-border/15 hover:border-violet-500/25 hover:bg-white/[0.04] transition-all group"
                          >
                            {resourceIcon(res.type)}
                            <span className="flex-1 text-sm text-muted-foreground group-hover:text-foreground transition-colors">{res.query}</span>
                            <Search className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {!currentSavedId && (
                    <p className="text-[11px] text-amber-400/80 bg-amber-500/5 p-2 rounded-lg border border-amber-500/10">
                      💾 Save this path to track your progress with checkboxes
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!generated && (
        <div className="text-center py-20 text-muted-foreground rounded-xl border border-border/20 bg-white/[0.01]">
          <Route className="w-16 h-16 mx-auto mb-4 opacity-20" />
          <p className="text-lg font-medium">No learning path generated yet</p>
          <p className="text-sm mt-1">Enter a topic above and click Generate</p>
        </div>
      )}
    </div>
  )
}
