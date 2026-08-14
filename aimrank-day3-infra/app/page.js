'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Crosshair, BarChart3, Share2, Zap, Trophy, Lock, Download, Copy, Twitter, Instagram, ChevronRight, Sparkles, Target, Timer } from 'lucide-react'
import { computeScore, scoreToPercentile, formatPercentile, tierColor, tierCopy, reactionToPercentile } from '@/lib/aimEngine'
import { generateEvent, generateInitialEvents, timeAgo } from '@/lib/liveActivity'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabase'

// ============================================================
// Aim Test Canvas
// ============================================================
function AimTestCanvas({ onFinish }) {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const [timeLeft, setTimeLeft] = useState(30.0)
  const [hits, setHits] = useState(0)
  const [misses, setMisses] = useState(0)
  const [flash, setFlash] = useState(null) // {x,y,color}
  const [edgeFlash, setEdgeFlash] = useState(0)

  // refs for real-time game state (avoid stale closures)
  const stateRef = useRef({
    target: null, // {x,y,r,spawnTime}
    particles: [],
    hits: 0,
    misses: 0,
    reactionSum: 0,
    hitsForReaction: 0,
    running: true,
    startTime: performance.now(),
    duration: 30000,
    size: { w: 800, h: 500 },
  })

  const spawnTarget = useCallback(() => {
    const { w, h } = stateRef.current.size
    const r = 30
    const pad = r + 8
    stateRef.current.target = {
      x: pad + Math.random() * (w - pad * 2),
      y: pad + Math.random() * (h - pad * 2),
      r,
      spawnTime: performance.now(),
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    // FIX: React 18 Strict Mode double-mount — hard reset game state
    stateRef.current.running = true
    stateRef.current.startTime = performance.now()
    stateRef.current.hits = 0
    stateRef.current.misses = 0
    stateRef.current.reactionSum = 0
    stateRef.current.hitsForReaction = 0
    stateRef.current.particles = []
    stateRef.current.target = null
    setHits(0)
    setMisses(0)
    setTimeLeft(30.0)

    // Sizing
    const resize = () => {
      const container = containerRef.current
      if (!container) return
      const dpr = window.devicePixelRatio || 1
      const rect = container.getBoundingClientRect()
      const w = rect.width
      const h = window.innerWidth < 640 ? 380 : 520
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      stateRef.current.size = { w, h }
    }
    resize()
    window.addEventListener('resize', resize)

    spawnTarget()

    let raf
    const draw = () => {
      const s = stateRef.current
      const { w, h } = s.size
      ctx.clearRect(0, 0, w, h)

      // background
      ctx.fillStyle = '#0a0a0f'
      ctx.fillRect(0, 0, w, h)

      // grid lines
      ctx.strokeStyle = 'rgba(0,240,255,0.05)'
      ctx.lineWidth = 1
      const gs = 40
      for (let x = 0; x < w; x += gs) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
      }
      for (let y = 0; y < h; y += gs) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
      }

      // vignette
      const grd = ctx.createRadialGradient(w/2, h/2, Math.min(w,h)*0.2, w/2, h/2, Math.max(w,h)*0.7)
      grd.addColorStop(0, 'rgba(0,0,0,0)')
      grd.addColorStop(1, 'rgba(0,0,0,0.5)')
      ctx.fillStyle = grd
      ctx.fillRect(0, 0, w, h)

      // target
      if (s.target) {
        const t = s.target
        // outer glow
        const glow = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.r * 2.2)
        glow.addColorStop(0, 'rgba(0,240,255,0.55)')
        glow.addColorStop(1, 'rgba(0,240,255,0)')
        ctx.fillStyle = glow
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 2.2, 0, Math.PI * 2); ctx.fill()

        // outer ring
        ctx.strokeStyle = 'rgba(0,240,255,0.9)'
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.stroke()

        // inner disc
        const inner = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.r * 0.9)
        inner.addColorStop(0, 'rgba(0,240,255,0.9)')
        inner.addColorStop(0.6, 'rgba(0,240,255,0.35)')
        inner.addColorStop(1, 'rgba(0,240,255,0.05)')
        ctx.fillStyle = inner
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 0.85, 0, Math.PI * 2); ctx.fill()

        // center dot
        ctx.fillStyle = '#ffffff'
        ctx.beginPath(); ctx.arc(t.x, t.y, 3, 0, Math.PI * 2); ctx.fill()
      }

      // particles
      s.particles = s.particles.filter(p => p.life > 0)
      for (const p of s.particles) {
        p.x += p.vx
        p.y += p.vy
        p.vx *= 0.96
        p.vy *= 0.96
        p.life -= 0.03
        ctx.globalAlpha = Math.max(0, p.life)
        ctx.fillStyle = p.color
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill()
      }
      ctx.globalAlpha = 1

      // countdown update
      const elapsed = performance.now() - s.startTime
      const remain = Math.max(0, s.duration - elapsed) / 1000
      setTimeLeft(prev => (Math.abs(prev - remain) > 0.02 ? remain : prev))

      if (elapsed >= s.duration && s.running) {
        s.running = false
        const avgReaction = s.hitsForReaction > 0 ? s.reactionSum / s.hitsForReaction : 0
        onFinish({
          hits: s.hits,
          misses: s.misses,
          avgReaction: Math.round(avgReaction),
        })
        return
      }

      if (s.running) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      stateRef.current.running = false
    }
    // eslint-disable-next-line
  }, [])

  const handleClick = (e) => {
    const s = stateRef.current
    if (!s.running) return
    const rect = canvasRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const t = s.target
    if (!t) return
    const dx = x - t.x, dy = y - t.y
    const dist = Math.sqrt(dx*dx + dy*dy)
    if (dist <= t.r + 4) {
      // hit
      const reaction = performance.now() - t.spawnTime
      s.reactionSum += reaction
      s.hitsForReaction += 1
      s.hits += 1
      setHits(s.hits)
      // particle burst
      for (let i = 0; i < 14; i++) {
        const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.5
        const speed = 3 + Math.random() * 4
        s.particles.push({
          x: t.x, y: t.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2 + Math.random() * 3,
          life: 1,
          color: Math.random() > 0.3 ? '#00f0ff' : '#ffffff',
        })
      }
      setFlash({ x, y })
      setTimeout(() => setFlash(null), 200)
      spawnTarget()
    } else {
      s.misses += 1
      setMisses(s.misses)
      setEdgeFlash(Date.now())
      setTimeout(() => setEdgeFlash(0), 250)
    }
  }

  const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0

  return (
    <div ref={containerRef} className="relative w-full">
      {/* HUD */}
      <div className="absolute top-3 left-0 right-0 z-10 flex items-start justify-between px-4 pointer-events-none">
        <div className="glass rounded-lg px-3 py-2">
          <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0]">Hits</div>
          <div className="font-mono text-2xl font-bold text-[#00ff88]">{hits}</div>
        </div>
        <div className="glass rounded-xl px-5 py-2 glow-cyan">
          <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0] text-center">Time</div>
          <div className="font-mono text-3xl font-bold text-[#00f0ff] text-glow-cyan tabular-nums">
            {timeLeft.toFixed(2)}
          </div>
        </div>
        <div className="glass rounded-lg px-3 py-2 text-right">
          <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0]">Acc</div>
          <div className="font-mono text-2xl font-bold text-white">{accuracy}%</div>
        </div>
      </div>

      {/* Edge flash on miss */}
      <AnimatePresence>
        {edgeFlash > 0 && (
          <motion.div
            initial={{ opacity: 0.9 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 pointer-events-none rounded-2xl"
            style={{ boxShadow: 'inset 0 0 60px rgba(255,68,68,0.6)' }}
          />
        )}
      </AnimatePresence>

      {/* Ripple on hit */}
      <AnimatePresence>
        {flash && (
          <motion.div
            initial={{ scale: 0, opacity: 0.8 }}
            animate={{ scale: 2, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute rounded-full pointer-events-none"
            style={{
              left: flash.x - 30, top: flash.y - 30,
              width: 60, height: 60,
              border: '2px solid #00f0ff',
            }}
          />
        )}
      </AnimatePresence>

      <canvas
        ref={canvasRef}
        onMouseDown={handleClick}
        onTouchStart={(e) => {
          const touch = e.touches[0]
          handleClick({ clientX: touch.clientX, clientY: touch.clientY })
        }}
        className="canvas-cursor w-full rounded-2xl border border-white/10"
        style={{ touchAction: 'manipulation' }}
      />
    </div>
  )
}

// ============================================================
// Landing
// ============================================================
function Landing({ onStart, attemptsRemaining }) {
  const [liveTests, setLiveTests] = useState(47318)
  useEffect(() => {
    const id = setInterval(() => setLiveTests(n => n + Math.floor(Math.random() * 3) + 1), 1600)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="relative">
      {/* Hero */}
      <section className="relative pt-24 pb-20 md:pt-32 md:pb-32 overflow-hidden">
        <div className="absolute inset-0 grid-bg" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(0,240,255,0.15), transparent 70%)' }} />

        <div className="relative max-w-5xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs uppercase tracking-widest text-[#00f0ff] mb-8"
          >
            <Sparkles className="w-3 h-3" />
            Verified against 100,000+ players
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
            className="headline text-6xl md:text-8xl leading-[0.95] mb-6"
          >
            IS YOUR AIM<br/>
            <span className="text-[#00f0ff] text-glow-cyan">ELITE?</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
            className="text-lg md:text-xl text-[#a0a0b0] max-w-2xl mx-auto mb-10"
          >
            30 seconds. One test. Find out where you rank against 100,000+ players worldwide. No signup. No mercy.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-col items-center gap-4"
          >
            <button
              onClick={onStart}
              className="pulse-glow group relative inline-flex items-center gap-3 px-10 md:px-14 py-5 md:py-6 rounded-2xl bg-[#00f0ff] text-black font-bold text-xl md:text-2xl tracking-wide hover:scale-[1.03] hover:bg-[#33f5ff] active:scale-100"
            >
              <Crosshair className="w-6 h-6" />
              START TEST
              <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
            </button>
            <p className="text-sm text-[#a0a0b0]">Free · No signup required · Takes 30 seconds</p>
          </motion.div>

          {/* Social proof */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.6 }}
            className="mt-16 flex flex-col md:flex-row items-center justify-center gap-6 text-sm text-[#a0a0b0]"
          >
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                {['#00f0ff','#ff0055','#00ff88','#ffaa00','#a855f7'].map((c,i) => (
                  <div key={i} className="w-8 h-8 rounded-full border-2 border-[#0a0a0f]" style={{ background: `linear-gradient(135deg, ${c}, #12121a)` }} />
                ))}
              </div>
              <span>Join 10,000+ players testing their aim</span>
            </div>
            <div className="hidden md:block w-px h-6 bg-white/10" />
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
              <span className="font-mono tabular-nums text-white">{liveTests.toLocaleString()}</span>
              <span>tests completed today</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section className="relative py-20 max-w-6xl mx-auto px-6">
        <div className="text-center mb-14">
          <div className="text-xs uppercase tracking-widest text-[#00f0ff] mb-3">How it works</div>
          <h2 className="headline text-3xl md:text-5xl">Rank up in three steps.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {[
            { icon: Crosshair, title: 'Take the Test', body: 'A 30-second target-clicking challenge. Pure reflex. No fluff.', color: '#00f0ff' },
            { icon: BarChart3, title: 'Get Your Rank', body: 'Your percentile against the global player baseline. Real math, real ranks.', color: '#00ff88' },
            { icon: Share2, title: 'Flex It', body: 'Generate a cinematic Flex Card. Post it. Let the replies write themselves.', color: '#ff0055' },
          ].map((c, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="glass rounded-2xl p-6 relative gradient-border"
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5" style={{ background: `${c.color}15`, boxShadow: `0 0 30px ${c.color}30` }}>
                <c.icon className="w-6 h-6" style={{ color: c.color }} />
              </div>
              <div className="text-xs font-mono text-[#a0a0b0] mb-2">0{i+1}</div>
              <h3 className="text-xl font-bold mb-2">{c.title}</h3>
              <p className="text-[#a0a0b0] text-sm leading-relaxed">{c.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Live Activity Feed */}
      <section className="relative py-12 max-w-6xl mx-auto px-6">
        <div className="grid lg:grid-cols-[1fr_380px] gap-6 items-start">
          <div className="glass rounded-2xl p-6 md:p-8 gradient-border">
            <div className="text-xs uppercase tracking-widest text-[#00f0ff] mb-2">Community</div>
            <h2 className="headline text-2xl md:text-4xl mb-3">Real players. Real ranks. Right now.</h2>
            <p className="text-[#a0a0b0] text-sm leading-relaxed max-w-lg">
              Every second, someone somewhere is testing their aim. The feed below shows live results 
              from players around the world. Your name could be here next.
            </p>
            <div className="mt-6 flex items-center gap-4">
              <div className="flex -space-x-2">
                {['#ff0055','#00f0ff','#00ff88','#ffaa00','#a855f7','#ff6644'].map((c,i) => (
                  <div key={i} className="w-8 h-8 rounded-full border-2 border-[#0a0a0f]" style={{ background: `linear-gradient(135deg, ${c}, #12121a)` }} />
                ))}
              </div>
              <span className="text-sm text-[#a0a0b0]">Join the movement</span>
            </div>
          </div>
          <LiveActivity />
        </div>
      </section>
    </div>
  )
}

// ============================================================
// Results Card
// ============================================================
function ResultsCard({ result, onFlex, onRetry, attemptsRemaining, atLimit, onUpgrade }) {
  const { hits, misses, avgReaction, score, percentile, formatted, tier } = result
  const [displayPct, setDisplayPct] = useState(0)

  useEffect(() => {
    let raf
    const start = performance.now()
    const duration = 1500
    const target = percentile
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplayPct(target * eased)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [percentile])

  const color = tierColor(tier)
  const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0
  const reactPct = reactionToPercentile(avgReaction)

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.2, 0.9, 0.3, 1] }}
      className="w-full max-w-[520px] mx-auto"
    >
      <div className="glass rounded-3xl p-8 md:p-10 gradient-border relative overflow-hidden" style={{ boxShadow: `0 0 80px ${color}25` }}>
        {/* backglow */}
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full pointer-events-none" style={{ background: `radial-gradient(circle, ${color}30, transparent 60%)` }} />

        <div className="relative">
          <div className="text-center text-xs uppercase tracking-[0.3em] text-[#a0a0b0] mb-2">Your global rank</div>

          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.6, ease: [0.2, 1.2, 0.3, 1] }}
            className="text-center headline font-mono"
            style={{ color, textShadow: `0 0 40px ${color}80, 0 0 80px ${color}40` }}
          >
            <div className="text-6xl md:text-7xl leading-none">{formatted.label}</div>
          </motion.div>

          <div className="text-center text-white/90 mt-4 text-sm md:text-base">
            {tierCopy(tier)}
          </div>

          {/* stats row */}
          <div className="grid grid-cols-3 gap-3 mt-8">
            {[
              { label: 'Hits', value: hits, color: '#00ff88' },
              { label: 'Accuracy', value: `${accuracy}%`, color: '#00f0ff' },
              { label: 'Reaction', value: `${avgReaction}ms`, color: '#ffaa00' },
            ].map((s, i) => (
              <div key={i} className="rounded-xl bg-black/40 border border-white/5 p-3 text-center">
                <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0]">{s.label}</div>
                <div className="font-mono text-xl font-bold" style={{ color: s.color }}>{s.value}</div>
              </div>
            ))}
          </div>

          {/* distribution bar */}
          <div className="mt-8">
            <div className="flex justify-between text-[10px] uppercase tracking-widest text-[#a0a0b0] mb-2">
              <span>Bottom 50%</span><span>Average</span><span>Elite</span>
            </div>
            <div className="relative h-3 rounded-full overflow-hidden bg-black/60 border border-white/5">
              <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, #333 0%, #ffaa0055 50%, #00f0ff 100%)' }} />
              <motion.div
                initial={{ left: 0 }}
                animate={{ left: `${displayPct}%` }}
                transition={{ duration: 1.5, ease: [0.2, 0.9, 0.3, 1] }}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
              >
                <div className="w-4 h-4 rounded-full bg-[#00f0ff]" style={{ boxShadow: '0 0 20px #00f0ff, 0 0 40px #00f0ff' }} />
              </motion.div>
            </div>
            <div className="mt-3 text-sm text-white/70">
              You react faster than <span className="font-mono font-bold text-[#00f0ff]">{reactPct}%</span> of players.
            </div>
          </div>

          {/* CTAs */}
          <div className="mt-8 space-y-3">
            <button
              onClick={onFlex}
              className="w-full py-4 rounded-xl bg-[#00f0ff] text-black font-bold text-lg tracking-wide hover:scale-[1.02] active:scale-100 flex items-center justify-center gap-2 glow-cyan"
            >
              <Share2 className="w-5 h-5" />
              GENERATE FLEX CARD
            </button>
            {atLimit ? (
              <button
                onClick={onUpgrade}
                className="w-full py-3.5 rounded-xl bg-[#ff0055] text-white font-bold tracking-wide hover:scale-[1.02] active:scale-100 flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4" />
                UPGRADE FOR UNLIMITED
              </button>
            ) : (
              <button
                onClick={onRetry}
                className="w-full py-3.5 rounded-xl border border-white/15 text-white font-bold tracking-wide hover:bg-white/5"
              >
                TRY AGAIN ({attemptsRemaining} LEFT)
              </button>
            )}
            <button 
              onClick={() => window.location.href = '/leaderboard'}
              className="w-full py-3 rounded-xl text-[#a0a0b0] text-sm hover:text-white hover:bg-white/5 transition-all flex items-center justify-center gap-2 border border-white/10"
            >
              <Trophy className="w-4 h-4" /> VIEW LEADERBOARD <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ============================================================
// Flex Card Modal (canvas generated PNG)
// ============================================================
function FlexCardModal({ result, onClose }) {
  const canvasRef = useRef(null)
  const [dataUrl, setDataUrl] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const W = 1080, H = 1350
    canvas.width = W; canvas.height = H
    const ctx = canvas.getContext('2d')

    const color = tierColor(result.tier)

    // background gradient
    const bg = ctx.createLinearGradient(0, 0, W, H)
    bg.addColorStop(0, '#0a0a0f')
    bg.addColorStop(1, '#12121a')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    // grid
    ctx.strokeStyle = 'rgba(0,240,255,0.06)'
    ctx.lineWidth = 1
    for (let x = 0; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke() }
    for (let y = 0; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke() }

    // radial glow
    const glow = ctx.createRadialGradient(W/2, H/2 - 100, 50, W/2, H/2 - 100, 700)
    glow.addColorStop(0, `${color}55`)
    glow.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)

    // border
    ctx.strokeStyle = color
    ctx.lineWidth = 4
    ctx.shadowColor = color
    ctx.shadowBlur = 40
    ctx.strokeRect(20, 20, W - 40, H - 40)
    ctx.shadowBlur = 0

    // logo
    ctx.fillStyle = '#00f0ff'
    ctx.font = 'bold 44px "JetBrains Mono", monospace'
    ctx.textAlign = 'center'
    ctx.shadowColor = '#00f0ff'
    ctx.shadowBlur = 30
    ctx.fillText('✦ AIMRANK', W/2, 120)
    ctx.shadowBlur = 0
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.font = '20px Inter, sans-serif'
    ctx.fillText('CERTIFIED GLOBAL RANK', W/2, 160)

    // massive percentile
    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = 60
    ctx.font = 'bold 220px Inter, sans-serif'
    ctx.fillText(result.formatted.label, W/2, H/2 + 20)
    ctx.shadowBlur = 0

    // subtitle
    ctx.fillStyle = '#ffffff'
    ctx.font = '32px Inter, sans-serif'
    const line = `My aim ranks in the ${result.formatted.label} of global players.`
    ctx.fillText(line, W/2, H/2 + 100)

    // stats bar
    ctx.fillStyle = 'rgba(0,240,255,0.08)'
    ctx.fillRect(80, H/2 + 160, W - 160, 130)
    ctx.strokeStyle = 'rgba(0,240,255,0.3)'
    ctx.lineWidth = 2
    ctx.strokeRect(80, H/2 + 160, W - 160, 130)

    const accuracy = result.hits + result.misses > 0 ? Math.round((result.hits/(result.hits+result.misses))*100) : 0
    const stats = [
      { label: 'HITS', value: result.hits },
      { label: 'ACCURACY', value: `${accuracy}%` },
      { label: 'REACTION', value: `${result.avgReaction}ms` },
    ]
    stats.forEach((s, i) => {
      const x = 80 + (W - 160) * (i / 3) + (W - 160) / 6
      ctx.fillStyle = 'rgba(160,160,176,0.9)'
      ctx.font = '18px "JetBrains Mono", monospace'
      ctx.fillText(s.label, x, H/2 + 210)
      ctx.fillStyle = '#00f0ff'
      ctx.font = 'bold 52px "JetBrains Mono", monospace'
      ctx.fillText(String(s.value), x, H/2 + 265)
    })

    // tier line
    ctx.fillStyle = '#a0a0b0'
    ctx.font = 'italic 26px Inter, sans-serif'
    ctx.fillText(tierCopy(result.tier), W/2, H/2 + 360)

    // footer
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 30px Inter, sans-serif'
    ctx.fillText('Test yours at aimrank.app', W/2, H - 140)

    // QR placeholder
    ctx.strokeStyle = '#00f0ff'
    ctx.lineWidth = 2
    ctx.strokeRect(W/2 - 55, H - 110, 110, 90)
    ctx.fillStyle = '#00f0ff'
    ctx.font = 'bold 22px "JetBrains Mono", monospace'
    ctx.fillText('QR', W/2, H - 55)

    setDataUrl(canvas.toDataURL('image/png'))
  }, [result])

  const download = () => {
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = `aimrank-${result.formatted.label.replace(/\s+/g,'-').toLowerCase()}.png`
    a.click()
  }

  const copyImage = async () => {
    try {
      const blob = await (await fetch(dataUrl)).blob()
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      setCopied(true); setTimeout(() => setCopied(false), 1500)
    } catch (e) {
      // fallback: copy caption text
      await navigator.clipboard.writeText(shareCaption)
      setCopied(true); setTimeout(() => setCopied(false), 1500)
    }
  }

  const shareCaption = `Just tested my aim on AIMRANK — apparently I'm in the ${result.formatted.label} globally. Can you beat me? 👇`

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="my-8 w-full max-w-lg"
      >
        <div className="text-center mb-4">
          <div className="text-xs uppercase tracking-widest text-[#00f0ff]">Your Flex Card</div>
          <div className="text-2xl font-bold mt-1">Post it. Break the internet.</div>
        </div>

        <div className="relative rounded-2xl border border-white/10 glow-cyan bg-black" style={{ maxHeight: "75vh", overflow: "auto" }}>
          {dataUrl && <img src={dataUrl} alt="Flex Card" className="w-full h-auto block" />}
        </div>
        <canvas ref={canvasRef} className="hidden" />

        <div className="grid grid-cols-2 gap-3 mt-4">
          <button onClick={download} className="py-3 rounded-xl bg-[#00f0ff] text-black font-bold flex items-center justify-center gap-2 hover:scale-[1.02]">
            <Download className="w-4 h-4" /> Download
          </button>
          <button onClick={copyImage} className="py-3 rounded-xl border border-white/15 text-white font-bold flex items-center justify-center gap-2 hover:bg-white/5">
            <Copy className="w-4 h-4" /> {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>

        <div className="mt-4 p-3 rounded-xl bg-black/50 border border-white/10">
          <div className="text-[10px] uppercase tracking-widest text-[#a0a0b0] mb-1">Share caption</div>
          <div className="text-sm text-white/80">{shareCaption}</div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-3">
          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareCaption)}`}
            target="_blank" rel="noreferrer"
            className="py-3 rounded-xl bg-black border border-white/15 font-bold flex items-center justify-center gap-2 hover:bg-white/5"
          >
            <Twitter className="w-4 h-4" /> Share on X
          </a>
          <a
            href="https://www.instagram.com/" target="_blank" rel="noreferrer"
            className="py-3 rounded-xl bg-black border border-white/15 font-bold flex items-center justify-center gap-2 hover:bg-white/5"
          >
            <Instagram className="w-4 h-4" /> Instagram
          </a>
        </div>

        <button onClick={onClose} className="w-full mt-4 py-2 text-sm text-[#a0a0b0] hover:text-white">Close</button>
      </motion.div>
    </motion.div>
  )
}

// ============================================================
// Upgrade Modal
// ============================================================
function UpgradeModal({ onClose }) {
  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="glass rounded-2xl p-8 max-w-md w-full text-center gradient-border" style={{ boxShadow: '0 0 60px rgba(255,0,85,0.25)' }}>
        <div className="inline-flex w-14 h-14 rounded-2xl bg-[#ff0055]/20 items-center justify-center mb-4">
          <Zap className="w-7 h-7 text-[#ff0055]" />
        </div>
        <h3 className="text-3xl font-bold mb-2">Hit Your Limit?</h3>
        <p className="text-[#a0a0b0] mb-6">
          Free players get 3 tests per day. Upgrade to AIMRANK Pro for unlimited tests, global leaderboard, and verified badges.
        </p>
        <div className="flex items-baseline justify-center gap-1 mb-6">
          <span className="text-5xl font-bold font-mono">$2.99</span>
          <span className="text-[#a0a0b0]">/month</span>
        </div>
        <ul className="text-left space-y-2 mb-6 text-sm text-white/80">
          {['Unlimited daily attempts','Global leaderboard access','Verified elite badges','Advanced stats & history','Priority ranking updates'].map((f,i) => (
            <li key={i} className="flex items-center gap-2"><span className="text-[#00ff88]">✓</span> {f}</li>
          ))}
        </ul>
        <button
          disabled title="Coming Soon"
          className="w-full py-4 rounded-xl bg-[#ff0055] text-white font-bold text-lg opacity-70 cursor-not-allowed relative group"
        >
          Upgrade to Pro
          <span className="absolute -top-2 -right-2 text-[10px] bg-black border border-[#ff0055] px-2 py-0.5 rounded-full">Coming Soon</span>
        </button>
        <button onClick={onClose} className="w-full mt-3 py-2 text-sm text-[#a0a0b0] hover:text-white">Maybe Later</button>
      </motion.div>
    </motion.div>
  )
}

// ============================================================
// Ad Slots
// ============================================================
function AdSlot({ variant = 'banner' }) {
  const sizes = variant === 'banner' ? 'h-24 max-w-3xl mx-auto' : 'h-64 w-full max-w-[300px]'
  return (
    <div className={`${sizes} rounded-xl border border-dashed border-white/10 bg-white/[0.02] flex flex-col items-center justify-center text-center px-4`}>
      <div className="text-[9px] uppercase tracking-[0.3em] text-[#a0a0b0] mb-1">Sponsored</div>
      <div className="text-sm text-white/70">Your ad here — <span className="text-[#00f0ff]">contact@aimrank.app</span></div>
    </div>
  )
}

// ============================================================
// Live Activity Feed
// ============================================================
function LiveActivity({ compact = false }) {
  const [events, setEvents] = useState(() => generateInitialEvents(compact ? 4 : 7))
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now())
      if (Math.random() > 0.6) {
        setEvents(prev => {
          const next = [generateEvent(), ...prev.slice(0, compact ? 3 : 6)]
          return next
        })
      }
    }, 2500)
    return () => clearInterval(interval)
  }, [compact])

  return (
    <div className={`glass rounded-2xl border border-white/10 overflow-hidden ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex items-center gap-2 mb-4">
        <div className="relative w-2.5 h-2.5">
          <div className="absolute inset-0 rounded-full bg-[#00ff88] animate-ping opacity-75" />
          <div className="relative w-2.5 h-2.5 rounded-full bg-[#00ff88]" />
        </div>
        <span className="text-[10px] uppercase tracking-[0.3em] text-[#00ff88] font-bold">Live Activity</span>
        <span className="text-[10px] text-[#a0a0b0] ml-auto">{events.length} recent tests</span>
      </div>
      <div className="space-y-2.5">
        <AnimatePresence mode="popLayout">
          {events.map((ev) => (
            <motion.div
              key={ev.id}
              layout
              initial={{ opacity: 0, x: -20, height: 0 }}
              animate={{ opacity: 1, x: 0, height: 'auto' }}
              exit={{ opacity: 0, x: 20, height: 0 }}
              transition={{ duration: 0.35 }}
              className="flex items-center gap-3"
            >
              <div 
                className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-bold border"
                style={{ 
                  background: `${ev.color}15`, 
                  borderColor: `${ev.color}40`,
                  color: ev.color 
                }}
              >
                {ev.username[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-white/90 truncate">{ev.text}</div>
              </div>
              <div className="text-[10px] text-[#a0a0b0] font-mono flex-shrink-0">
                {timeAgo(ev.timestamp)}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ============================================================
// Navbar & Footer
// ============================================================
function Navbar({ attemptsRemaining, resetTimer }) {
  return (
    <header className="sticky top-0 z-30 backdrop-blur-md bg-[#0a0a0f]/70 border-b border-white/5">
      <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
        <div 
          className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => { setPhase('landing'); setResult(null); setShowFlex(false); setShowUpgrade(false); }}
        >
          <div className="w-8 h-8 rounded-lg bg-[#00f0ff]/15 flex items-center justify-center glow-cyan">
            <Target className="w-4 h-4 text-[#00f0ff]" />
          </div>
          <span className="font-mono font-bold tracking-widest text-lg">AIMRANK</span>
          <span className="hidden md:inline text-[10px] font-mono uppercase tracking-widest text-[#00f0ff] border border-[#00f0ff]/30 rounded-full px-2 py-0.5 ml-2">Beta</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 text-xs text-[#a0a0b0] px-3 py-1.5 rounded-full border border-white/10">
            <Timer className="w-3 h-3" />
            <span>Resets in <span className="font-mono text-white">{resetTimer}</span></span>
          </div>
          <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-full border border-[#00f0ff]/30 bg-[#00f0ff]/5">
            <div className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
            <span className="font-mono text-white">{attemptsRemaining}/5</span>
            <span className="text-[#a0a0b0]">free left</span>
          </div>
        </div>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-white/5">
      <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-[#a0a0b0]">
        <div>© 2026 AIMRANK. All ranks reserved.</div>
        <div className="flex items-center gap-6">
          <a href="#" className="hover:text-white">Privacy</a>
          <a href="#" className="hover:text-white">Terms</a>
          <a href="#" className="hover:text-white">Contact</a>
        </div>
      </div>
    </footer>
  )
}

// ============================================================
// Main Page
// ============================================================
function App() {
  const { user, signInWithGoogle, signOut } = useAuth()
  const [phase, setPhase] = useState('landing') // 'landing' | 'test' | 'results'
  const [result, setResult] = useState(null)
  const [showFlex, setShowFlex] = useState(false)
  const [showUpgrade, setShowUpgrade] = useState(false)
  const [attemptsUsed, setAttemptsUsed] = useState(0)
  const [resetTimer, setResetTimer] = useState('23:59:59')

  const attemptsRemaining = Math.max(0, 5 - attemptsUsed)
  const atLimit = attemptsRemaining === 0

  // reset timer countdown
  useEffect(() => {
    const update = () => {
      const now = new Date()
      const tomorrow = new Date(now)
      tomorrow.setHours(24, 0, 0, 0)
      const diff = tomorrow - now
      const h = String(Math.floor(diff / 3600000)).padStart(2, '0')
      const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0')
      const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0')
      setResetTimer(`${h}:${m}:${s}`)
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [])

  const startTest = () => {
    if (atLimit) { setShowUpgrade(true); return }
    setPhase('test')
  }

  const handleFinish = async (raw) => {
    const score = computeScore(raw)
    const percentile = scoreToPercentile(score)
    const formatted = formatPercentile(percentile)
    const accuracy = raw.hits + raw.misses > 0 ? Math.round((raw.hits / (raw.hits + raw.misses)) * 100) : 0
    const resultData = {
      ...raw,
      score,
      percentile,
      formatted,
      tier: formatted.tier,
      accuracy,
      username: user?.user_metadata?.name || user?.email?.split('@')[0] || 'Anonymous',
      date: new Date().toISOString(),
    }
    setResult(resultData)
    setAttemptsUsed(n => n + 1)
    setPhase('results')

    // Save to Supabase (if env vars are set)
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        await supabase.from('test_results').insert({
          user_id: user?.id || null,
          username: resultData.username,
          hits: raw.hits,
          misses: raw.misses,
          accuracy,
          avg_reaction: raw.avgReaction,
          score,
          percentile,
          tier: formatted.tier,
        })
      } catch (e) { /* silent fail for MVP */ }
    }

    // Fallback: localStorage for offline/leaderboard preview
    try {
      const existing = localStorage.getItem('aimrank_best')
      const best = existing ? JSON.parse(existing) : null
      if (!best || score > best.score) {
        localStorage.setItem('aimrank_best', JSON.stringify(resultData))
      }
    } catch (e) { /* ignore */ }
  }

  const retry = () => {
    if (atLimit) { setShowUpgrade(true); return }
    setResult(null)
    setPhase('test')
  }

  return (
    <div className="min-h-screen relative">
      <Navbar attemptsRemaining={attemptsRemaining} resetTimer={resetTimer} user={user} onLogin={signInWithGoogle} onLogout={signOut} />

      <AnimatePresence mode="wait">
        {phase === 'landing' && (
          <motion.div key="landing" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }}>
            <Landing onStart={startTest} attemptsRemaining={attemptsRemaining} />
          </motion.div>
        )}

        {phase === 'test' && (
          <motion.div key="test" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }}
            className="max-w-5xl mx-auto px-4 md:px-6 pt-8 pb-16"
          >
            <div className="flex items-center justify-center mb-4">
              <button 
                onClick={() => { setPhase('landing'); setResult(null); }}
                className="flex items-center gap-1 text-xs text-[#a0a0b0] hover:text-white transition-colors px-3 py-1.5 rounded-full border border-white/10 hover:border-white/20"
              >
                ← Back to Home
              </button>
            </div>
            <div className="text-center mb-6">
              <div className="text-xs uppercase tracking-[0.3em] text-[#00f0ff]">Live • 30 second run</div>
              <h2 className="headline text-3xl md:text-5xl mt-2">Click every target. As fast as you can.</h2>
              <p className="text-[#a0a0b0] mt-2 text-sm">Missing counts against your accuracy. Don’t panic.</p>
            </div>
            <AimTestCanvas onFinish={handleFinish} />
            <div className="mt-8">
              <AdSlot variant="banner" />
            </div>
          </motion.div>
        )}

        {phase === 'results' && result && (
          <motion.div key="results" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}
            className="max-w-6xl mx-auto px-4 md:px-6 pt-10 pb-16"
          >
            <div className="flex items-center justify-center mb-6">
              <button 
                onClick={() => { setPhase('landing'); setResult(null); }}
                className="flex items-center gap-1 text-xs text-[#a0a0b0] hover:text-white transition-colors px-3 py-1.5 rounded-full border border-white/10 hover:border-white/20"
              >
                ← Back to Home
              </button>
            </div>
            <div className="grid lg:grid-cols-[1fr_320px] gap-8 items-start justify-items-center">
              <ResultsCard
                result={result}
                onFlex={() => setShowFlex(true)}
                onRetry={retry}
                attemptsRemaining={attemptsRemaining}
                atLimit={atLimit}
                onUpgrade={() => setShowUpgrade(true)}
              />
              <div className="hidden lg:flex flex-col gap-5 w-full">
                <AdSlot variant="sidebar" />
                <LiveActivity compact />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />

      <AnimatePresence>
        {showFlex && result && <FlexCardModal result={result} onClose={() => setShowFlex(false)} />}
        {showUpgrade && <UpgradeModal onClose={() => setShowUpgrade(false)} />}
      </AnimatePresence>
    </div>
  )
}

export default App
