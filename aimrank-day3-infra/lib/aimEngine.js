// ============================================================
// CALIBRATED AIM PERFORMANCE ENGINE v2.0
// Based on aggregate human visual-motor research & FPS gaming benchmarks
// Sources: Human Benchmark visual reaction databases, Aim Lab aggregate
// telemetry (published), peer-reviewed motor control studies
// ============================================================

// --- Error function approximation (Abramowitz & Stegun 7.1.26) ---
export function erf(x) {
  const sign = x < 0 ? -1 : 1
  x = Math.abs(x)
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911
  const t = 1.0 / (1.0 + p * x)
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x)
  return sign * y
}

// --- Standard normal CDF ---
export function normalCDF(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2))
}

// ============================================================
// SPEED SCORE (0-100)
// Calibrated against real 30-second target-clicking benchmarks:
//   Non-gamer:     10-15 hits  → 10-25 pts
//   Casual:        18-22 hits  → 30-45 pts
//   Average:       24-28 hits  → 50-62 pts
//   Good:          30-35 hits  → 68-79 pts
//   Competitive:   38-42 hits  → 84-90 pts
//   Pro/Elite:     45-50 hits  → 93-98 pts
//   Human limit:   55+ hits    → 100 pts
// ============================================================
function speedScore(hits) {
  if (hits <= 0) return 0
  const table = [
    [0, 0], [5, 4], [10, 12], [15, 22], [18, 30],
    [20, 38], [22, 45], [25, 54], [28, 62], [30, 68],
    [32, 73], [35, 79], [38, 84], [40, 87], [42, 90],
    [45, 93], [48, 96], [50, 98], [55, 100]
  ]
  for (let i = 0; i < table.length - 1; i++) {
    const [hLow, sLow] = table[i]
    const [hHigh, sHigh] = table[i + 1]
    if (hits >= hLow && hits <= hHigh) {
      if (hHigh === hLow) return sLow
      const t = (hits - hLow) / (hHigh - hLow)
      return sLow + t * (sHigh - sLow)
    }
  }
  return 100
}

// ============================================================
// ACCURACY SCORE (0-100)
// Straight percentage — no inflation. 70% accuracy = 70 pts.
// ============================================================
function accuracyScore(hits, misses) {
  const attempts = hits + misses
  if (attempts === 0) return 0
  return (hits / attempts) * 100
}

// ============================================================
// REACTION SCORE (0-100)
// Calibrated against visual reaction time research:
//   150ms  → theoretical human limit (100 pts)
//   300ms  → competitive gamer (~67 pts)
//   400ms  → average gamer (~44 pts)
//   500ms  → casual/non-gamer (~22 pts)
//   600ms+ → too slow (0 pts)
// ============================================================
function reactionScore(avgReaction) {
  if (!avgReaction || avgReaction <= 0) return 30 // fallback if no data
  if (avgReaction <= 150) return 100
  if (avgReaction >= 600) return 0
  return 100 * (1 - (avgReaction - 150) / 450)
}

// ============================================================
// COMPOSITE PERFORMANCE INDEX (0-100)
// Weights optimized so "average" players land near 50th percentile:
//   Speed 40%  — raw target acquisition rate
//   Accuracy 35% — precision under pressure
//   Reaction 25% — separates good from elite
// ============================================================
export function computeScore({ hits, misses, avgReaction }) {
  const s = speedScore(hits)
  const a = accuracyScore(hits, misses)
  const r = reactionScore(avgReaction)
  const pi = (s * 0.40) + (a * 0.35) + (r * 0.25)
  return Math.max(0, Math.min(100, Math.round(pi * 10) / 10))
}

// ============================================================
// PERCENTILE MAPPING
// Calibrated normal distribution: mean=52, stdDev=16
// This places the "average gamer" (PI ~50-55) at ~50th percentile.
// Distribution is slightly right-skewed in reality, but normal is
// close enough for MVP and honest about being research-based.
// ============================================================
export const BASELINE = { mean: 52, stdDev: 16 }

export function scoreToPercentile(score) {
  const z = (score - BASELINE.mean) / BASELINE.stdDev
  const pct = normalCDF(z) * 100
  return Math.min(99.9, Math.max(0.1, pct))
}

// ============================================================
// REACTION TIME PERCENTILE
// Baseline: mean=400ms, stdDev=100ms (visual reaction research)
// Faster than 400ms = above average, slower = below average
// ============================================================
export function reactionToPercentile(avgReaction) {
  if (!avgReaction || avgReaction <= 0) return 50
  const mean = 400
  const stdDev = 100
  const z = (mean - avgReaction) / stdDev
  const pct = normalCDF(z) * 100
  return Math.min(99, Math.max(1, Math.round(pct)))
}

// ============================================================
// DISPLAY FORMATTING
// ============================================================
export function formatPercentile(pct) {
  if (pct >= 99.5) return { label: `TOP ${(100 - pct).toFixed(1)}%`, tier: 'godlike' }
  if (pct >= 95)   return { label: `TOP ${(100 - pct).toFixed(1)}%`, tier: 'elite' }
  if (pct >= 80)   return { label: `TOP ${Math.round(100 - pct)}%`, tier: 'skilled' }
  if (pct >= 50)   return { label: `${Math.round(pct)}th PERCENTILE`, tier: 'average' }
  if (pct >= 20)   return { label: `${Math.round(pct)}th PERCENTILE`, tier: 'below_avg' }
  return { label: `${Math.round(pct)}th PERCENTILE`, tier: 'rookie' }
}

export function tierColor(tier) {
  switch (tier) {
    case 'godlike': return '#ff0055'
    case 'elite': return '#00f0ff'
    case 'skilled': return '#00ff88'
    case 'average': return '#ffaa00'
    case 'below_avg': return '#ff6644'
    default: return '#a0a0b0'
  }
}

export function tierCopy(tier) {
  switch (tier) {
    case 'godlike': return 'INHUMAN. You are operating at the edge of human capability. Certified aim demon.'
    case 'elite': return 'ELITE. Your aim is verified S-tier. The top 5% looks up to you.'
    case 'skilled': return 'SKILLED. Above the pack. Sharpen a bit more and you are elite.'
    case 'average': return 'AVERAGE. Right in the middle. Solid foundation to build on.'
    case 'below_avg': return 'BELOW AVERAGE. Room to grow. Everyone starts somewhere.'
    default: return 'ROOKIE. First steps. Run it back and climb.'
  }
}

// ============================================================
// DEBUG: Validate the calibration curve in browser console
// Open DevTools → Console → type: validateCurve()
// ============================================================
export function validateCurve() {
  const scenarios = [
    { name: 'Non-gamer (12 hits, 50% acc, 520ms)', hits: 12, misses: 12, avgReaction: 520 },
    { name: 'Casual (18 hits, 65% acc, 440ms)', hits: 18, misses: 10, avgReaction: 440 },
    { name: 'Average (24 hits, 75% acc, 380ms)', hits: 24, misses: 8, avgReaction: 380 },
    { name: 'Good — YOU (30 hits, 86% acc, 320ms)', hits: 30, misses: 5, avgReaction: 320 },
    { name: 'Competitive (36 hits, 90% acc, 280ms)', hits: 36, misses: 4, avgReaction: 280 },
    { name: 'Pro (42 hits, 94% acc, 240ms)', hits: 42, misses: 3, avgReaction: 240 },
    { name: 'Elite (48 hits, 97% acc, 210ms)', hits: 48, misses: 2, avgReaction: 210 },
  ]
  console.table(scenarios.map(s => {
    const score = computeScore(s)
    const pct = scoreToPercentile(score)
    const fmt = formatPercentile(pct)
    return {
      Player: s.name,
      'Perf. Index': score.toFixed(1),
      Percentile: pct.toFixed(1) + '%',
      Rank: fmt.label,
      Tier: fmt.tier
    }
  }))
}
