export const PROGRESS_KEY = 'nbn:round:v1'

// Screens inside a test round that are safe to resume after a reload.
export const ROUND_SCREENS = [
  'intro1', 'read', 'question', 'intro2', 'patience', 'intro3', 'skip', 'intro4',
  'phone', 'self', 'result1', 'result2', 'intro5', 'scenario', 'plan',
]

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Save the in-progress round. Never throws. */
export function saveProgress(storage, snap) {
  try {
    storage.setItem(PROGRESS_KEY, JSON.stringify({ v: 1, ...snap }))
  } catch {
    // Ignore storage failures.
  }
}

/** Load the in-progress round, or null when missing/invalid. */
export function loadProgress(storage) {
  try {
    const d = JSON.parse(storage.getItem(PROGRESS_KEY))
    if (!isObj(d) || d.v !== 1) return null
    if (!ROUND_SCREENS.includes(d.screen)) return null
    if (!isObj(d.rec) || !Array.isArray(d.rec.selfAnswers)) return null
    if (!Number.isInteger(d.idx) || d.idx < 0) return null
    if (d.mode !== 'first' && d.mode !== 'retest') return null
    if (!Array.isArray(d.choices)) return null
    if (d.screen === 'plan' && !(isObj(d.plan) && Array.isArray(d.plan.top) && Array.isArray(d.plan.plan))) return null
    return { screen: d.screen, idx: d.idx, rec: d.rec, mode: d.mode, choices: d.choices, plan: d.plan ?? null }
  } catch {
    return null
  }
}

export function clearProgress(storage) {
  try {
    storage.removeItem(PROGRESS_KEY)
  } catch {
    // Ignore storage failures.
  }
}
