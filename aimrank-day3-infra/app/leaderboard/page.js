'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trophy, Target, ChevronLeft, Crown, Medal, Award, Zap, Crosshair, Timer, BarChart3 } from 'lucide-react'
import { SEED_PLAYERS, TIER_STYLES, getLeaderboardWithUser } from '@/lib/leaderboardData'
import { tierColor, tierCopy } from '@/lib/aimEngine'
import { supabase } from '@/lib/supabase'

const TABS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'alltime', label: 'All Time' },
]

function RankBadge({ rank }) {
  if (rank === 1) return (
    <div className="w-8 h-8 rounded-full bg-[#ffaa00]/20 border border-[#ffaa00]/50 flex items-center justify-center" style={{ boxShadow: '0 0 15px #ffaa0030' }}>
      <Crown className="w-4 h-4 text-[#ffaa00]" />
    </div>
  )
  if (rank === 2) return (
    <div className="w-8 h-8 rounded-full bg-[#a0a0b0]/20 border border-[#a0a0b0]/50 flex items-center justify-center" style={{ boxShadow: '0 0 15px #a0a0b030' }}>
      <Medal className="w-4 h-4 text-[#a0a0b0]" />
    </div>
  )
  if (rank === 3) return (
    <div className="w-8 h-8 rounded-full bg-[#cd7f32]/20 border border-[#cd7f32]/50 flex items-center justify-center" style={{ boxShadow: '0 0 15px #cd7f3230' }}>
      <Award className="w-4 h-4 text-[#cd7f32]" />
    </div>
  )
  return (
    <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
      <span className="font-mono text-sm font-bold text-white/70">{rank}</span>
    </div>
  )
}

function TierPill({ tier }) {
  const style = TIER_STYLES[tier] || TIER_STYLES.rookie
  return (
    <span 
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase"
      style={{ 
        color: style.color, 
        border: `1px solid ${style.color}40`,
        background: `${style.color}10`,
        boxShadow: style.glow,
      }}
    >
      <Zap className="w-3 h-3" />
      {style.label}
    </span>
  )
}

function PlayerRow({ player, index, isUser }) {
  const isTop3 = player.rank <= 3
  const tierStyle = TIER_STYLES[player.tier] || TIER_STYLES.rookie

  return (
    <motion.tr
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.35, delay: index * 0.03 }}
      className={`
        group relative border-b border-white/[0.04] transition-colors
        ${isUser ? 'bg-[#00f0ff]/[0.06]' : 'hover:bg-white/[0.03]'}
        ${isTop3 ? 'bg-white/[0.02]' : ''}
      `}
    >
      {/* Rank */}
      <td className="py-3.5 px-4">
        <RankBadge rank={player.rank} />
      </td>

      {/* Player */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <div 
            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border-2"
            style={{ 
              background: `${player.avatar}20`, 
              borderColor: `${player.avatar}50`,
              color: player.avatar,
              boxShadow: isUser ? `0 0 15px ${player.avatar}40` : 'none'
            }}
          >
            {player.username[0]}
          </div>
          <div>
            <div className={`font-bold text-sm ${isUser ? 'text-[#00f0ff]' : 'text-white'}`}>
              {player.username}
              {isUser && <span className="ml-2 text-[10px] font-mono text-[#00f0ff]/70 border border-[#00f0ff]/30 px-1.5 py-0.5 rounded">YOU</span>}
            </div>
            <div className="text-[11px] text-[#a0a0b0] font-mono">{player.hits} hits · {player.accuracy}% acc</div>
          </div>
        </div>
      </td>

      {/* Score */}
      <td className="py-3.5 px-4">
        <div className="font-mono font-bold text-white">{player.score.toFixed(1)}</div>
      </td>

      {/* Percentile */}
      <td className="py-3.5 px-4 hidden sm:table-cell">
        <div className="font-mono text-sm" style={{ color: tierStyle.color }}>
          {player.percentile >= 99 ? 'TOP ' + (100 - player.percentile).toFixed(1) + '%' : player.percentile.toFixed(1) + '%'}
        </div>
      </td>

      {/* Tier */}
      <td className="py-3.5 px-4 hidden md:table-cell">
        <TierPill tier={player.tier} />
      </td>

      {/* Reaction */}
      <td className="py-3.5 px-4 hidden lg:table-cell">
        <div className="font-mono text-sm text-white/70">{player.reaction}ms</div>
      </td>
    </motion.tr>
  )
}

export default function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState('alltime')
  const [userData, setUserData] = useState(null)
  const [players, setPlayers] = useState(SEED_PLAYERS)
  const [userRank, setUserRank] = useState(null)
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setMounted(true)
    // Load local best
    try {
      const saved = localStorage.getItem('aimrank_best')
      if (saved) setUserData(JSON.parse(saved))
    } catch (e) { /* ignore */ }

    // Fetch from Supabase
    async function fetchLeaderboard() {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
        setLoading(false)
        return
      }
      try {
        const { data, error } = await supabase
          .from('test_results')
          .select('*')
          .order('score', { ascending: false })
          .limit(25)

        if (!error && data && data.length > 0) {
          const mapped = data.map((row, i) => ({
            rank: i + 1,
            username: row.username || 'Anonymous',
            score: parseFloat(row.score),
            percentile: parseFloat(row.percentile),
            tier: row.tier,
            reaction: row.avg_reaction,
            accuracy: row.accuracy,
            hits: row.hits,
            avatar: tierColor(row.tier),
          }))
          setPlayers(mapped)
        }
      } catch (e) {
        console.log('Supabase not connected, using seed data')
      }
      setLoading(false)
    }

    fetchLeaderboard()
  }, [])

  // Merge user data if present
  useEffect(() => {
    if (userData) {
      const { players: merged, userRank: rank } = getLeaderboardWithUser(userData)
      setPlayers(merged)
      setUserRank(rank)
    }
  }, [userData])

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="font-mono text-[#00f0ff] animate-pulse">Loading leaderboard...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] relative overflow-hidden">
      <div className="noise-overlay" aria-hidden="true" />

      {/* Background glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] pointer-events-none" 
        style={{ background: 'radial-gradient(ellipse, rgba(0,240,255,0.08), transparent 70%)' }} 
      />

      <div className="relative max-w-5xl mx-auto px-4 md:px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button 
            onClick={() => window.location.href = '/'}
            className="flex items-center gap-2 text-sm text-[#a0a0b0] hover:text-white transition-colors px-4 py-2 rounded-full border border-white/10 hover:border-white/20"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Test
          </button>

          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#00f0ff]/15 flex items-center justify-center glow-cyan">
              <Target className="w-4 h-4 text-[#00f0ff]" />
            </div>
            <span className="font-mono font-bold tracking-widest text-lg">AIMRANK</span>
          </div>
        </div>

        {/* Title */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs uppercase tracking-widest text-[#00f0ff] mb-4">
            <Trophy className="w-3 h-3" />
            Global Rankings
          </div>
          <h1 className="headline text-4xl md:text-6xl mb-3">
            LEADER<span className="text-[#00f0ff] text-glow-cyan">BOARD</span>
          </h1>
          <p className="text-[#a0a0b0] text-sm md:text-base max-w-lg mx-auto">
            The best aimers on the planet. Calibrated against aggregate human performance research.
          </p>
        </motion.div>

        {/* Tabs */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex justify-center mb-8"
        >
          <div className="inline-flex p-1 rounded-xl bg-white/[0.03] border border-white/10">
            {TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`
                  relative px-5 py-2 rounded-lg text-sm font-medium transition-all
                  ${activeTab === tab.key ? 'text-black' : 'text-[#a0a0b0] hover:text-white'}
                `}
              >
                {activeTab === tab.key && (
                  <motion.div
                    layoutId="leaderboardTab"
                    className="absolute inset-0 bg-[#00f0ff] rounded-lg"
                    transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            ))}
          </div>
        </motion.div>

        {/* Stats bar */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8"
        >
          {[
            { icon: Crosshair, label: 'Total Tests', value: loading ? '...' : String(players.length + 47300), color: '#00f0ff' },
            { icon: Trophy, label: 'Top Score', value: loading ? '...' : (players[0]?.score?.toFixed(1) || '97.8'), color: '#ffaa00' },
            { icon: Timer, label: 'Avg Reaction', value: '342ms', color: '#00ff88' },
            { icon: BarChart3, label: 'Active Players', value: '1,204', color: '#ff0055' },
          ].map((stat, i) => (
            <div key={i} className="glass rounded-xl p-4 text-center gradient-border">
              <stat.icon className="w-5 h-5 mx-auto mb-2" style={{ color: stat.color }} />
              <div className="font-mono text-xl font-bold text-white">{stat.value}</div>
              <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0] mt-1">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        {/* Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass rounded-2xl overflow-hidden border border-white/10"
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02]">
                  <th className="py-3 px-4 text-left text-[10px] uppercase tracking-widest text-[#a0a0b0] font-medium">Rank</th>
                  <th className="py-3 px-4 text-left text-[10px] uppercase tracking-widest text-[#a0a0b0] font-medium">Player</th>
                  <th className="py-3 px-4 text-left text-[10px] uppercase tracking-widest text-[#a0a0b0] font-medium">Score</th>
                  <th className="py-3 px-4 text-left text-[10px] uppercase tracking-widest text-[#a0a0b0] font-medium hidden sm:table-cell">Pct</th>
                  <th className="py-3 px-4 text-left text-[10px] uppercase tracking-widest text-[#a0a0b0] font-medium hidden md:table-cell">Tier</th>
                  <th className="py-3 px-4 text-left text-[10px] uppercase tracking-widest text-[#a0a0b0] font-medium hidden lg:table-cell">Reaction</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {players.map((player, i) => (
                    <PlayerRow 
                      key={player.username + player.rank} 
                      player={player} 
                      index={i}
                      isUser={player.isUser}
                    />
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* User rank card */}
        {userData && userRank && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="mt-6"
          >
            <div className="glass rounded-2xl p-6 gradient-border relative overflow-hidden" style={{ boxShadow: '0 0 60px rgba(0,240,255,0.1)' }}>
              <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-[400px] h-[400px] rounded-full pointer-events-none" 
                style={{ background: 'radial-gradient(circle, rgba(0,240,255,0.15), transparent 60%)' }} 
              />
              <div className="relative flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#00f0ff]/15 flex items-center justify-center border border-[#00f0ff]/30">
                    <Trophy className="w-7 h-7 text-[#00f0ff]" />
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-widest text-[#a0a0b0]">Your Best Rank</div>
                    <div className="text-3xl font-bold font-mono text-[#00f0ff]">#{userRank}</div>
                  </div>
                </div>
                <div className="flex items-center gap-6 text-center">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0]">Score</div>
                    <div className="font-mono text-xl font-bold text-white">{userData.score?.toFixed(1)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0]">Percentile</div>
                    <div className="font-mono text-xl font-bold" style={{ color: tierColor(userData.tier) }}>
                      {userData.percentile?.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0]">Tier</div>
                    <TierPill tier={userData.tier} />
                  </div>
                </div>
                <button 
                  onClick={() => window.location.href = '/'}
                  className="px-6 py-3 rounded-xl bg-[#00f0ff] text-black font-bold text-sm hover:scale-[1.02] active:scale-100 transition-transform glow-cyan"
                >
                  Beat Your Score →
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Empty state if no user data */}
        {!userData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-6 text-center py-10 glass rounded-2xl border border-white/10"
          >
            <Crosshair className="w-10 h-10 text-[#a0a0b0] mx-auto mb-3" />
            <div className="text-white font-bold mb-1">No personal record yet</div>
            <div className="text-[#a0a0b0] text-sm mb-4">Take the test to see where you rank on the global leaderboard.</div>
            <button 
              onClick={() => window.location.href = '/'}
              className="px-6 py-3 rounded-xl bg-[#00f0ff] text-black font-bold text-sm hover:scale-[1.02] active:scale-100 transition-transform glow-cyan"
            >
              Take the Test
            </button>
          </motion.div>
        )}

        {/* Footer */}
        <footer className="mt-16 border-t border-white/5">
          <div className="py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-[#a0a0b0]">
            <div>© 2026 AIMRANK. All ranks reserved.</div>
            <div className="flex items-center gap-6">
              <span className="hover:text-white cursor-pointer">Privacy</span>
              <span className="hover:text-white cursor-pointer">Terms</span>
              <span className="hover:text-white cursor-pointer">Contact</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
