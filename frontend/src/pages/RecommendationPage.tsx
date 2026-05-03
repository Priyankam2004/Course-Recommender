import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Sparkles, X } from 'lucide-react'
import type { RootState, AppDispatch } from '../store'
import { fetchRecommendations } from '../store/resourceSlice'
import ResourceCard from '../components/ResourceCard'
import type { Resource } from '../store/resourceSlice'
import { api } from '../api/client'

export default function RecommendationPage() {
  const dispatch = useDispatch<AppDispatch>()
  const { user } = useSelector((s: RootState) => s.auth)
  const { recommendations, loading } = useSelector((s: RootState) => s.resources)
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const [explaining, setExplaining] = useState<Resource | null>(null)
  const [explanation, setExplanation] = useState('')
  const [explainLoading, setExplainLoading] = useState(false)

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      dispatch(fetchRecommendations({ query, topic: topic || undefined }))
    }
  }

  const handleExplain = async (resource: Resource) => {
    setExplaining(resource)
    setExplainLoading(true)
    try {
      const { data } = await api.post('/api/llm/explain', { resource })
      setExplanation(data.explanation)
    } catch {
      setExplanation('Unable to generate explanation at this time.')
    }
    setExplainLoading(false)
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-violet-400" /> AI Recommendations
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Get personalized resource recommendations powered by hybrid AI</p>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="What do you want to learn? (e.g., 'machine learning with Python')"
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all"
          />
        </div>
        <input
          type="text"
          value={topic}
          onChange={e => setTopic(e.target.value)}
          placeholder="Topic (optional)"
          className="px-4 py-3 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all sm:w-48"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-violet-600 to-cyan-600 text-white hover:from-violet-500 hover:to-cyan-500 transition-all shadow-lg shadow-violet-500/20 disabled:opacity-50 flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" /> Recommend
        </button>
      </form>

      {/* Results */}
      {loading ? (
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
      ) : recommendations.length > 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            Found {recommendations.length} recommendations for "<span className="text-foreground">{query}</span>"
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommendations.map((r, i) => {
              const rId = String(r._id)
              const isLiked = user?.likedResources?.some((lr: any) => String(lr._id || lr) === rId)
              const isSaved = user?.savedResources?.some((sr: any) => String(sr._id || sr) === rId)
              return (
                <ResourceCard key={r._id || i} resource={r} index={i} onExplain={handleExplain} isLiked={isLiked} isSaved={isSaved} />
              )
            })}
          </div>
        </>
      ) : query ? (
        <div className="text-center py-20 text-muted-foreground">
          <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium">No recommendations found</p>
          <p className="text-sm mt-1">Try a different search query</p>
        </div>
      ) : (
        <div className="text-center py-20 text-muted-foreground">
          <Sparkles className="w-16 h-16 mx-auto mb-4 opacity-20" />
          <p className="text-lg font-medium">Enter a query to get started</p>
          <p className="text-sm mt-1">Our AI will find the best resources for you</p>
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            {['React hooks tutorial', 'Python machine learning', 'System design patterns', 'Docker kubernetes'].map(q => (
              <button
                key={q}
                onClick={() => { setQuery(q); dispatch(fetchRecommendations({ query: q })) }}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-white/5 border border-border/30 hover:border-violet-500/30 hover:bg-violet-500/5 transition-all"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Explain modal */}
      <AnimatePresence>
        {explaining && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setExplaining(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-border/30 bg-[hsl(240,10%,5%)] p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-violet-400" /> AI Explanation
                </h3>
                <button onClick={() => setExplaining(null)} className="p-1 rounded-md hover:bg-white/5">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mb-4 p-3 rounded-lg bg-white/[0.02] border border-border/20">
                <p className="text-sm font-medium">{explaining.title}</p>
                <p className="text-xs text-muted-foreground mt-1">{explaining.topic} · {explaining.difficulty}</p>
              </div>
              {explainLoading ? (
                <div className="flex items-center gap-3 py-4">
                  <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
                    <Sparkles className="w-5 h-5 text-violet-400" />
                  </motion.div>
                  <span className="text-sm text-muted-foreground">Generating explanation...</span>
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">{explanation}</p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
