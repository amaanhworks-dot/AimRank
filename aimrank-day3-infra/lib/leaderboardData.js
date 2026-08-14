// ============================================================
// LEADERBOARD SEED DATA
// 25 realistic entries calibrated to the new scoring engine
// Scores range 0-100, percentiles mapped via normalCDF(mean=52, stdDev=16)
// ============================================================

export const SEED_PLAYERS = [
  { rank: 1, username: "VORTEX", score: 97.8, percentile: 99.8, tier: "godlike", reaction: 198, accuracy: 98, hits: 49, avatar: "#ff0055" },
  { rank: 2, username: "S1MPLE", score: 95.4, percentile: 99.5, tier: "godlike", reaction: 210, accuracy: 97, hits: 47, avatar: "#ff0055" },
  { rank: 3, username: "PHANTOM", score: 93.1, percentile: 99.1, tier: "elite", reaction: 225, accuracy: 96, hits: 45, avatar: "#00f0ff" },
  { rank: 4, username: "TENZ", score: 90.7, percentile: 98.4, tier: "elite", reaction: 235, accuracy: 95, hits: 43, avatar: "#00f0ff" },
  { rank: 5, username: "ACE", score: 88.2, percentile: 97.4, tier: "elite", reaction: 245, accuracy: 94, hits: 42, avatar: "#00f0ff" },
  { rank: 6, username: "FLICK", score: 85.6, percentile: 95.8, tier: "elite", reaction: 258, accuracy: 93, hits: 40, avatar: "#00f0ff" },
  { rank: 7, username: "REFLEX", score: 82.9, percentile: 93.2, tier: "skilled", reaction: 270, accuracy: 91, hits: 38, avatar: "#00ff88" },
  { rank: 8, username: "SNIPER", score: 80.3, percentile: 89.8, tier: "skilled", reaction: 285, accuracy: 90, hits: 36, avatar: "#00ff88" },
  { rank: 9, username: "CLUTCH", score: 77.8, percentile: 85.1, tier: "skilled", reaction: 298, accuracy: 89, hits: 35, avatar: "#00ff88" },
  { rank: 10, username: "RUSH", score: 75.2, percentile: 79.2, tier: "skilled", reaction: 310, accuracy: 87, hits: 33, avatar: "#00ff88" },
  { rank: 11, username: "BLAZE", score: 72.5, percentile: 71.8, tier: "skilled", reaction: 325, accuracy: 85, hits: 31, avatar: "#00ff88" },
  { rank: 12, username: "NOVA", score: 69.8, percentile: 62.9, tier: "average", reaction: 340, accuracy: 83, hits: 29, avatar: "#ffaa00" },
  { rank: 13, username: "STRIKER", score: 67.1, percentile: 53.2, tier: "average", reaction: 355, accuracy: 81, hits: 27, avatar: "#ffaa00" },
  { rank: 14, username: "BOLT", score: 64.4, percentile: 43.4, tier: "average", reaction: 370, accuracy: 79, hits: 26, avatar: "#ffaa00" },
  { rank: 15, username: "DASH", score: 61.7, percentile: 34.2, tier: "average", reaction: 385, accuracy: 77, hits: 24, avatar: "#ffaa00" },
  { rank: 16, username: "SURGE", score: 58.9, percentile: 25.8, tier: "average", reaction: 400, accuracy: 75, hits: 22, avatar: "#ffaa00" },
  { rank: 17, username: "SPARK", score: 56.2, percentile: 18.7, tier: "average", reaction: 415, accuracy: 73, hits: 21, avatar: "#ffaa00" },
  { rank: 18, username: "DRIFT", score: 53.4, percentile: 13.2, tier: "below_avg", reaction: 430, accuracy: 70, hits: 19, avatar: "#ff6644" },
  { rank: 19, username: "GLITCH", score: 50.6, percentile: 9.1, tier: "below_avg", reaction: 450, accuracy: 68, hits: 18, avatar: "#ff6644" },
  { rank: 20, username: "STATIC", score: 47.8, percentile: 6.1, tier: "below_avg", reaction: 470, accuracy: 65, hits: 16, avatar: "#ff6644" },
  { rank: 21, username: "LAG", score: 44.9, percentile: 3.9, tier: "rookie", reaction: 495, accuracy: 62, hits: 15, avatar: "#a0a0b0" },
  { rank: 22, username: "PIXEL", score: 42.1, percentile: 2.4, tier: "rookie", reaction: 520, accuracy: 58, hits: 13, avatar: "#a0a0b0" },
  { rank: 23, username: "NOOB", score: 39.2, percentile: 1.4, tier: "rookie", reaction: 550, accuracy: 55, hits: 12, avatar: "#a0a0b0" },
  { rank: 24, username: "POTATO", score: 36.3, percentile: 0.8, tier: "rookie", reaction: 580, accuracy: 52, hits: 10, avatar: "#a0a0b0" },
  { rank: 25, username: "TURTLE", score: 33.4, percentile: 0.4, tier: "rookie", reaction: 620, accuracy: 48, hits: 9, avatar: "#a0a0b0" },
]

export const TIER_STYLES = {
  godlike: { color: "#ff0055", label: "GODLIKE", glow: "0 0 20px #ff005555" },
  elite:   { color: "#00f0ff", label: "ELITE",   glow: "0 0 20px #00f0ff55" },
  skilled: { color: "#00ff88", label: "SKILLED", glow: "0 0 20px #00ff8855" },
  average: { color: "#ffaa00", label: "AVERAGE", glow: "0 0 20px #ffaa0055" },
  below_avg: { color: "#ff6644", label: "BELOW AVG", glow: "0 0 20px #ff664455" },
  rookie:  { color: "#a0a0b0", label: "ROOKIE",  glow: "none" },
}

export function getLeaderboardWithUser(userEntry) {
  if (!userEntry || !userEntry.score) return { players: SEED_PLAYERS, userRank: null }

  const all = [...SEED_PLAYERS]
  all.push({
    rank: 0,
    username: userEntry.username || "YOU",
    score: userEntry.score,
    percentile: userEntry.percentile,
    tier: userEntry.tier,
    reaction: userEntry.avgReaction,
    accuracy: userEntry.accuracy,
    hits: userEntry.hits,
    avatar: "#ffffff",
    isUser: true,
  })

  all.sort((a, b) => b.score - a.score)
  all.forEach((p, i) => { p.rank = i + 1 })

  const userRank = all.findIndex(p => p.isUser) + 1
  return { players: all, userRank }
}
