import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { motion } from 'framer-motion'
import { Search, Filter, X, Sparkles, Loader2 } from 'lucide-react'
import type { RootState, AppDispatch } from '../store'
import { fetchTopics, fetchRecommendations, clearSearch } from '../store/resourceSlice'
import ResourceCard from '../components/ResourceCard'
import { api } from '../api/client'
import type { Resource } from '../store/resourceSlice'

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced']
const SOURCES = ['github', 'youtube']

export default function TopicExplorer() {
  const dispatch = useDispatch<AppDispatch>()
  const { user } = useSelector((s: RootState) => s.auth)
  const { topics } = useSelector((s: RootState) => s.resources)
  const [search, setSearch] = useState('')
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null)
  const [selectedDiff, setSelectedDiff] = useState<string | null>(null)
  const [selectedSource, setSelectedSource] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)

  // Live fetched resources
  const [liveResults, setLiveResults] = useState<Resource[]>([])
  const [liveLoading, setLiveLoading] = useState(false)

  // CF recommended resources
  const [cfResults, setCfResults] = useState<Resource[]>([])
  const [cfLoading, setCfLoading] = useState(false)

  useEffect(() => {
    dispatch(fetchTopics())
  }, [dispatch])

  // Fetch live resources from GitHub + YouTube when topic or search changes
  useEffect(() => {
    const query = search || selectedTopic
    if (!query) {
      setLiveResults([])
      setCfResults([])
      return
    }

    const timeout = setTimeout(async () => {
      setLiveLoading(true)
      try {
        const { data } = await api.get('/api/explore', { params: { topic: query } })
        let results: Resource[] = data.resources || []

        // Client-side filtering
        if (selectedDiff) results = results.filter((r: Resource) => r.difficulty === selectedDiff)
        if (selectedSource) results = results.filter((r: Resource) => r.source === selectedSource)

        setLiveResults(results)
      } catch (err) {
        console.error('Live fetch error:', err)
        setLiveResults([])
      }
      setLiveLoading(false)

      // Also fetch CF recommendations for this topic
      setCfLoading(true)
      try {
        const { data } = await api.get('/api/resources/recommendations', {
          params: { query, topic: selectedTopic || undefined }
        })
        setCfResults(data.resources || [])
      } catch {
        setCfResults([])
      }
      setCfLoading(false)
    }, 600)

    return () => clearTimeout(timeout)
  }, [search, selectedTopic, selectedDiff, selectedSource])

  const clearFilters = () => {
    setSearch('')
    setSelectedTopic(null)
    setSelectedDiff(null)
    setSelectedSource(null)
  }

  const hasFilters = search || selectedTopic || selectedDiff || selectedSource

  const topicColors = [
    'from-violet-500/20 to-violet-500/5', 'from-cyan-500/20 to-cyan-500/5',
    'from-pink-500/20 to-pink-500/5', 'from-amber-500/20 to-amber-500/5',
    'from-emerald-500/20 to-emerald-500/5', 'from-blue-500/20 to-blue-500/5',
    'from-rose-500/20 to-rose-500/5', 'from-indigo-500/20 to-indigo-500/5',
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Explore Topics</h1>
        <p className="text-sm text-muted-foreground mt-1">Search any topic to fetch live resources from GitHub & YouTube</p>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search a topic (e.g., 'React', 'Machine Learning')..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`p-2.5 rounded-xl border transition-all ${showFilters ? 'bg-violet-500/10 border-violet-500/30 text-violet-400' : 'bg-white/5 border-border/50 text-muted-foreground hover:border-border'}`}
        >
          <Filter className="w-4 h-4" />
        </button>
        {hasFilters && (
          <button onClick={clearFilters} className="p-2.5 rounded-xl bg-white/5 border border-border/50 text-muted-foreground hover:text-foreground transition-all">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filters */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="space-y-3 p-4 rounded-xl border border-border/30 bg-[hsl(240,10%,6%)]"
        >
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">Difficulty</label>
            <div className="flex flex-wrap gap-2">
              {DIFFICULTIES.map(d => (
                <button
                  key={d}
                  onClick={() => setSelectedDiff(selectedDiff === d ? null : d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition-all
                    ${selectedDiff === d ? 'bg-violet-500/15 text-violet-300 border-violet-500/30' : 'bg-white/5 text-muted-foreground border-border/30 hover:border-border/60'}`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">Source</label>
            <div className="flex flex-wrap gap-2">
              {SOURCES.map(s => (
                <button
                  key={s}
                  onClick={() => setSelectedSource(selectedSource === s ? null : s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition-all
                    ${selectedSource === s ? 'bg-violet-500/15 text-violet-300 border-violet-500/30' : 'bg-white/5 text-muted-foreground border-border/30 hover:border-border/60'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Topic pills */}
      <div>
        <h2 className="text-sm font-medium text-muted-foreground mb-3">Browse by Topic</h2>
        <div className="flex flex-wrap gap-2">
          {topics.map((topic, i) => (
            <motion.button
              key={topic.name}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.03 }}
              onClick={() => setSelectedTopic(selectedTopic === topic.name ? null : topic.name)}
              className={`px-4 py-2 rounded-xl text-sm font-medium border transition-all
                ${selectedTopic === topic.name
                  ? 'bg-gradient-to-r from-violet-500/20 to-cyan-500/10 text-violet-300 border-violet-500/30'
                  : `bg-gradient-to-r ${topicColors[i % topicColors.length]} border-border/30 text-foreground hover:border-border/60`}`}
            >
              {topic.name}
              <span className="ml-2 text-xs text-muted-foreground">({topic.count})</span>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Live Results */}
      {(search || selectedTopic) && (
        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Search className="w-5 h-5 text-violet-400" />
            Live Results for "{search || selectedTopic}"
          </h2>
          {liveLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <motion.div
                  key={i}
                  animate={{ opacity: [0.3, 0.6, 0.3] }}
                  transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.1 }}
                  className="h-64 rounded-xl bg-white/[0.02] border border-border/20"
                />
              ))}
            </div>
          ) : liveResults.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {liveResults.map((r, i) => {
                const rId = String(r._id)
                const isLiked = user?.likedResources?.some((lr: any) => String(lr._id || lr) === rId)
                const isSaved = user?.savedResources?.some((sr: any) => String(sr._id || sr) === rId)
                return (
                  <ResourceCard key={r.url || i} resource={r} index={i} isLiked={isLiked} isSaved={isSaved} />
                )
              })}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No resources found. Try a different topic.</p>
            </div>
          )}
        </div>
      )}

      {/* CF Recommended Section */}
      {(search || selectedTopic) && (
        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyan-400" />
            Recommended For You
          </h2>
          {cfLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading personalized recommendations...
            </div>
          ) : cfResults.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {cfResults.map((r, i) => {
                const rId = String(r._id)
                const isLiked = user?.likedResources?.some((lr: any) => String(lr._id || lr) === rId)
                const isSaved = user?.savedResources?.some((sr: any) => String(sr._id || sr) === rId)
                return (
                  <ResourceCard key={r._id || r.url || i} resource={r} index={i} isLiked={isLiked} isSaved={isSaved} />
                )
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground rounded-xl border border-border/20 bg-white/[0.01]">
              <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm">Interact with more resources to get personalized recommendations!</p>
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {!search && !selectedTopic && (
        <div className="text-center py-20 text-muted-foreground">
          <Search className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium">Search for a topic to start exploring</p>
          <p className="text-sm mt-1">Or click on a topic pill above</p>
        </div>
      )}
    </div>
  )
}
