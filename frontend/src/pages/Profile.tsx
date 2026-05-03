import { useState, useEffect } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { motion } from 'framer-motion'
import { User, Mail, Star, Zap, Award, Bookmark, Heart, BookOpen, Save, Loader2, Plus, X } from 'lucide-react'
import type { RootState, AppDispatch } from '../store'
import { fetchUser } from '../store/authSlice'
import { api } from '../api/client'
import ResourceCard from '../components/ResourceCard'
import type { Resource } from '../store/resourceSlice'

export default function Profile() {
  const dispatch = useDispatch<AppDispatch>()
  const { user } = useSelector((s: RootState) => s.auth)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState(user?.name || '')
  const [interests, setInterests] = useState<string[]>(user?.interests || [])
  const [newInterest, setNewInterest] = useState('')
  const [skills, setSkills] = useState<Array<{ name: string; level: number }>>(user?.skills || [])
  const [newSkillName, setNewSkillName] = useState('')
  const [activeTab, setActiveTab] = useState<'saved' | 'liked' | 'history'>('saved')
  const [history, setHistory] = useState<any[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  useEffect(() => {
    if (activeTab === 'history' && history.length === 0) {
      setHistoryLoading(true)
      api.get('/api/interactions/history').then(res => {
        setHistory(res.data)
        setHistoryLoading(false)
      }).catch(err => {
        console.error('Failed to fetch history:', err)
        setHistoryLoading(false)
      })
    }
  }, [activeTab])

  const handleSave = async () => {
    setSaving(true)
    try {
      await api.put('/api/users/profile', { name, interests, skills })
      dispatch(fetchUser())
      setEditing(false)
    } catch (err) {
      console.error('Failed to save profile:', err)
    }
    setSaving(false)
  }

  const addInterest = () => {
    if (newInterest.trim() && !interests.includes(newInterest.trim())) {
      setInterests([...interests, newInterest.trim()])
      setNewInterest('')
    }
  }

  const removeInterest = (interest: string) => {
    setInterests(interests.filter(i => i !== interest))
  }

  const addSkill = () => {
    if (newSkillName.trim() && !skills.find(s => s.name === newSkillName.trim())) {
      setSkills([...skills, { name: newSkillName.trim(), level: 50 }])
      setNewSkillName('')
    }
  }

  const updateSkillLevel = (idx: number, level: number) => {
    const updated = [...skills]
    updated[idx].level = level
    setSkills(updated)
  }

  const removeSkill = (idx: number) => {
    setSkills(skills.filter((_, i) => i !== idx))
  }

  const xpForNextLevel = (user?.level || 1) * 100
  const xpProgress = ((user?.xp || 0) % 100) / 100

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Profile Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] p-6"
      >
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-2xl font-bold text-white flex-shrink-0">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold">{user?.name || 'User'}</h1>
            <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
              <Mail className="w-3.5 h-3.5" /> {user?.email || ''}
            </p>
            <div className="flex items-center gap-4 mt-3 text-sm">
              <span className="flex items-center gap-1.5 text-violet-400">
                <Zap className="w-4 h-4" /> Level {user?.level || 1}
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <Star className="w-4 h-4" /> {user?.xp || 0} XP
              </span>
              <span className="flex items-center gap-1.5 text-emerald-400">
                <BookOpen className="w-4 h-4" /> {user?.completedResources?.length || 0} completed
              </span>
            </div>
            {/* XP Progress */}
            <div className="mt-3">
              <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                <span>Level {user?.level || 1}</span>
                <span>{user?.xp || 0} / {xpForNextLevel} XP</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 transition-all"
                  style={{ width: `${xpProgress * 100}%` }}
                />
              </div>
            </div>
          </div>
          <button
            onClick={() => editing ? handleSave() : setEditing(true)}
            disabled={saving}
            className="px-4 py-2 rounded-xl text-sm font-medium border transition-all flex items-center gap-2 flex-shrink-0 bg-violet-500/10 text-violet-400 border-violet-500/30 hover:bg-violet-500/20"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editing ? <Save className="w-4 h-4" /> : <User className="w-4 h-4" />}
            {editing ? 'Save' : 'Edit Profile'}
          </button>
        </div>
      </motion.div>

      {/* Edit Form */}
      {editing && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] p-6 space-y-5"
        >
          {/* Name */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/25 transition-all"
            />
          </div>

          {/* Interests */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">Interests</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {interests.map(interest => (
                <span key={interest} className="flex items-center gap-1 px-3 py-1 rounded-full bg-violet-500/10 text-violet-300 text-xs border border-violet-500/20">
                  {interest}
                  <button onClick={() => removeInterest(interest)} className="ml-1 hover:text-red-400">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newInterest}
                onChange={e => setNewInterest(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addInterest())}
                placeholder="Add interest..."
                className="flex-1 px-4 py-2 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none transition-all"
              />
              <button onClick={addInterest} className="p-2 rounded-xl bg-white/5 border border-border/50 hover:bg-white/10 transition-all">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Skills */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">Skills</label>
            <div className="space-y-3 mb-3">
              {skills.map((skill, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <span className="text-sm font-medium w-32 truncate">{skill.name}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={skill.level}
                    onChange={e => updateSkillLevel(idx, parseInt(e.target.value))}
                    className="flex-1 accent-violet-500"
                  />
                  <span className="text-xs text-muted-foreground w-10 text-right">{skill.level}%</span>
                  <button onClick={() => removeSkill(idx)} className="p-1 hover:text-red-400 text-muted-foreground">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSkillName}
                onChange={e => setNewSkillName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                placeholder="Add skill..."
                className="flex-1 px-4 py-2 rounded-xl bg-white/5 border border-border/50 text-sm focus:border-violet-500/50 focus:outline-none transition-all"
              />
              <button onClick={addSkill} className="p-2 rounded-xl bg-white/5 border border-border/50 hover:bg-white/10 transition-all">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            onClick={() => setEditing(false)}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Cancel
          </button>
        </motion.div>
      )}

      {/* Badges */}
      {user?.badges && user.badges.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Award className="w-5 h-5 text-yellow-500" /> Earned Badges
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {user.badges.map(badge => (
              <div key={badge.id} className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] text-center">
                <span className="text-3xl">{badge.icon}</span>
                <span className="text-xs font-semibold">{badge.name}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Saved / Liked Tabs */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <div className="flex items-center gap-4 mb-4">
          <button
            onClick={() => setActiveTab('saved')}
            className={`flex items-center gap-2 text-sm font-semibold pb-2 border-b-2 transition-all ${
              activeTab === 'saved' ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Bookmark className="w-4 h-4" /> Saved ({user?.savedResources?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('liked')}
            className={`flex items-center gap-2 text-sm font-semibold pb-2 border-b-2 transition-all ${
              activeTab === 'liked' ? 'border-pink-400 text-pink-400' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Heart className="w-4 h-4" /> Liked ({user?.likedResources?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 text-sm font-semibold pb-2 border-b-2 transition-all ${
              activeTab === 'history' ? 'border-amber-400 text-amber-400' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Zap className="w-4 h-4" /> History
          </button>
        </div>

        {activeTab === 'saved' && user?.savedResources && user.savedResources.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(user.savedResources as Resource[]).map((r, i) => {
              const rId = String(r._id)
              const isAlsoLiked = user?.likedResources?.some((lr: any) => String(lr._id || lr) === rId)
              return <ResourceCard key={r._id || i} resource={r} index={i} isSaved isLiked={isAlsoLiked} />
            })}
          </div>
        ) : activeTab === 'liked' && user?.likedResources && user.likedResources.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(user.likedResources as Resource[]).map((r, i) => {
              const rId = String(r._id)
              const isAlsoSaved = user?.savedResources?.some((sr: any) => String(sr._id || sr) === rId)
              return <ResourceCard key={r._id || i} resource={r} index={i} isLiked isSaved={isAlsoSaved} />
            })}
          </div>
        ) : activeTab === 'history' ? (
          historyLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
            </div>
          ) : history.length > 0 ? (
            <div className="space-y-4">
              {history.map((h, i) => (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={h._id || i}
                  className="p-4 rounded-xl border border-border/30 bg-[hsl(240,10%,6%)] flex items-start gap-4"
                >
                  <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold mb-1">
                      {h.type === 'click' ? 'Viewed' : h.type === 'save' ? 'Saved' : h.type === 'like' ? 'Liked' : 'Interacted with'}{' '}
                      <span className="text-violet-400">{h.resourceId?.title || 'Resource'}</span>
                    </h4>
                    <p className="text-xs text-muted-foreground">{new Date(h.createdAt).toLocaleString()}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground rounded-xl border border-border/20 bg-white/[0.01]">
              <p className="text-sm">No interaction history yet</p>
            </div>
          )
        ) : (
          <div className="text-center py-8 text-muted-foreground rounded-xl border border-border/20 bg-white/[0.01]">
            <p className="text-sm">No {activeTab} resources yet</p>
          </div>
        )}
      </motion.div>
    </div>
  )
}
