// ============================================================
// LIVE ACTIVITY ENGINE
// Generates realistic fake recent test events to make the site
// feel alive even with zero real users.
// ============================================================

const PLAYER_POOL = [
  'VORTEX', 'S1MPLE', 'PHANTOM', 'TENZ', 'ACE', 'FLICK', 'REFLEX',
  'SNIPER', 'CLUTCH', 'RUSH', 'BLAZE', 'NOVA', 'STRIKER', 'BOLT',
  'DASH', 'SURGE', 'SPARK', 'DRIFT', 'GLITCH', 'STATIC', 'LAG',
  'PIXEL', 'NOOB', 'POTATO', 'TURTLE', 'SHADOW', 'WRAITH', 'VIPER',
  'FROST', 'ECHO', 'ONYX', 'REAPER', 'GHOST', 'HAVOC', 'TITAN',
]

const ACTIONS = [
  (name, pct, tier) => ({ text: `${name} just hit ${pct}`, tier }),
  (name, pct, tier) => ({ text: `${name} reached ${tier.toUpperCase()} tier`, tier }),
  (name, pct, tier) => ({ text: `${name} scored ${pct} on their first try`, tier }),
  (name, pct, tier) => ({ text: `${name} beat their personal best: ${pct}`, tier }),
  (name, pct, tier) => ({ text: `${name} is now ${pct} globally`, tier }),
]

const TIERS = [
  { tier: 'godlike', pct: 'TOP 0.2%', color: '#ff0055', weight: 2 },
  { tier: 'elite', pct: 'TOP 1.6%', color: '#00f0ff', weight: 5 },
  { tier: 'skilled', pct: 'TOP 8%', color: '#00ff88', weight: 12 },
  { tier: 'average', pct: 'TOP 35%', color: '#ffaa00', weight: 25 },
  { tier: 'below_avg', pct: '34th PERCENTILE', color: '#ff6644', weight: 30 },
  { tier: 'rookie', pct: '12th PERCENTILE', color: '#a0a0b0', weight: 26 },
]

function weightedRandom(items) {
  const total = items.reduce((s, i) => s + i.weight, 0)
  let r = Math.random() * total
  for (const item of items) {
    r -= item.weight
    if (r <= 0) return item
  }
  return items[0]
}

function randomPlayer() {
  return PLAYER_POOL[Math.floor(Math.random() * PLAYER_POOL.length)]
}

function randomAction(name, tierData) {
  const actionFn = ACTIONS[Math.floor(Math.random() * ACTIONS.length)]
  return actionFn(name, tierData.pct, tierData.tier)
}

export function generateEvent() {
  const tierData = weightedRandom(TIERS)
  const name = randomPlayer()
  const action = randomAction(name, tierData)
  return {
    id: Math.random().toString(36).slice(2, 9),
    username: name,
    text: action.text,
    tier: tierData.tier,
    color: tierData.color,
    timestamp: Date.now(),
  }
}

export function generateInitialEvents(count = 8) {
  const events = []
  let now = Date.now()
  for (let i = 0; i < count; i++) {
    const ev = generateEvent()
    ev.timestamp = now - (i * (3000 + Math.random() * 7000))
    events.push(ev)
  }
  return events
}

export function timeAgo(timestamp) {
  const diff = Date.now() - timestamp
  if (diff < 5000) return 'just now'
  if (diff < 15000) return 'few seconds ago'
  if (diff < 30000) return '15s ago'
  if (diff < 60000) return '30s ago'
  if (diff < 120000) return '1m ago'
  return `${Math.floor(diff / 60000)}m ago`
}
