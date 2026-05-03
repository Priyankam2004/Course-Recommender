import { useDispatch } from 'react-redux'
import { fetchUser } from '../store/authSlice'
import { motion } from 'framer-motion'
import { Heart, Bookmark, ExternalLink, Sparkles, Github, Youtube, Star } from 'lucide-react'
import { useState, useEffect, useCallback } from 'react'
import type { Resource } from '../store/resourceSlice'
import { trackInteraction, untrackInteraction } from '../api/client'
import type { AppDispatch } from '../store'

interface Props {
  resource: Resource
  index?: number
  onExplain?: (resource: Resource) => void
  isLiked?: boolean
  isSaved?: boolean
}

const difficultyColors: Record<string, string> = {
  beginner: 'from-emerald-500/20 to-emerald-500/5 text-emerald-400 border-emerald-500/30',
  intermediate: 'from-amber-500/20 to-amber-500/5 text-amber-400 border-amber-500/30',
  advanced: 'from-rose-500/20 to-rose-500/5 text-rose-400 border-rose-500/30',
}

export default function ResourceCard({ resource, index = 0, onExplain, isLiked = false, isSaved = false }: Props) {
  const dispatch = useDispatch<AppDispatch>()
  const [liked, setLiked] = useState(isLiked)
  const [saved, setSaved] = useState(isSaved)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setLiked(isLiked)
  }, [isLiked])

  useEffect(() => {
    setSaved(isSaved)
  }, [isSaved])

  // Pass either the _id (if available) or the full resource object for auto-upsert
  const getResourceRef = useCallback(() => {
    return resource._id ? resource._id : resource
  }, [resource])

  const handleLike = async () => {
    if (loading) return
    setLoading(true)
    const wasLiked = liked
    setLiked(!wasLiked)

    try {
      const ref = getResourceRef()
      if (!wasLiked) {
        const result = await trackInteraction(ref, 'like')
        if (!result) {
          setLiked(wasLiked) // revert on failure
        }
      } else {
        const result = await untrackInteraction(ref, 'like')
        if (!result) {
          setLiked(wasLiked) // revert on failure
        }
      }
      dispatch(fetchUser())
    } catch {
      setLiked(wasLiked) // revert on error
    }
    setLoading(false)
  }

  const handleSave = async () => {
    if (loading) return
    setLoading(true)
    const wasSaved = saved
    setSaved(!wasSaved)

    try {
      const ref = getResourceRef()
      if (!wasSaved) {
        const result = await trackInteraction(ref, 'save')
        if (!result) {
          setSaved(wasSaved) // revert on failure
        }
      } else {
        const result = await untrackInteraction(ref, 'save')
        if (!result) {
          setSaved(wasSaved) // revert on failure
        }
      }
      dispatch(fetchUser())
    } catch {
      setSaved(wasSaved) // revert on error
    }
    setLoading(false)
  }

  const handleView = () => {
    const ref = getResourceRef()
    trackInteraction(ref, 'click')
    window.open(resource.url, '_blank')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group relative rounded-xl border border-border/50 bg-[hsl(240,10%,6%)] hover:border-violet-500/30 transition-all duration-300 overflow-hidden"
    >
      {/* Hover glow */}
      <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      <div className="relative p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            {resource.source === 'github' ? (
              <div className="p-1.5 rounded-md bg-white/5">
                <Github className="w-4 h-4 text-gray-400" />
              </div>
            ) : (
              <div className="p-1.5 rounded-md bg-red-500/10">
                <Youtube className="w-4 h-4 text-red-400" />
              </div>
            )}
            <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              {resource.source}
            </span>
          </div>
          <div className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border bg-gradient-to-r ${difficultyColors[resource.difficulty] || difficultyColors.beginner}`}>
            {resource.difficulty}
          </div>
        </div>

        {/* Title */}
        <h3 className="font-semibold text-sm leading-snug mb-2 line-clamp-2 group-hover:text-violet-300 transition-colors">
          {resource.title}
        </h3>

        {/* Description */}
        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mb-4">
          {resource.description}
        </p>

        {/* Meta */}
        <div className="flex items-center gap-3 mb-4 text-[11px] text-muted-foreground">
          {resource.author && <span className="truncate">{resource.author}</span>}
          {resource.duration && <span>⏱ {resource.duration}</span>}
          {resource.stars ? (
            <span className="flex items-center gap-1"><Star className="w-3 h-3 text-yellow-500" />{(resource.stars / 1000).toFixed(0)}k</span>
          ) : null}
          <span className="ml-auto flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${resource.popularity > 85 ? 'bg-emerald-400' : resource.popularity > 70 ? 'bg-amber-400' : 'bg-gray-400'}`} />
            {resource.popularity}%
          </span>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {resource.tags?.slice(0, 3).map((tag: string) => (
            <span key={tag} className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] text-muted-foreground font-medium">
              {tag}
            </span>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-3 border-t border-border/30">
          <button
            onClick={handleLike}
            disabled={loading}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
              ${liked ? 'bg-pink-500/15 text-pink-400 border border-pink-500/30' : 'hover:bg-white/5 text-muted-foreground border border-transparent'}
              ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
            {liked ? 'Liked' : 'Like'}
          </button>
          <button
            onClick={handleSave}
            disabled={loading}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
              ${saved ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30' : 'hover:bg-white/5 text-muted-foreground border border-transparent'}
              ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
            {saved ? 'Saved' : 'Save'}
          </button>
          <button onClick={handleView}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-white/5 text-muted-foreground border border-transparent transition-all">
            <ExternalLink className="w-3.5 h-3.5" />View
          </button>
          {onExplain && (
            <button
              onClick={() => onExplain(resource)}
              className="ml-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gradient-to-r from-violet-500/15 to-cyan-500/15 text-violet-300 border border-violet-500/20 hover:border-violet-500/40 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />Explain
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}
