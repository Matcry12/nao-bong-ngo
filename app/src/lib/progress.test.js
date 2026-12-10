import { describe, it, expect } from 'vitest'
import { PROGRESS_KEY, saveProgress, loadProgress, clearProgress } from './progress.js'

const fakeStorage = () => {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  }
}
const boom = { getItem() { throw new Error('x') }, setItem() { throw new Error('x') }, removeItem() { throw new Error('x') } }
const snap = { screen: 'question', idx: 2, rec: { correct: 1, selfAnswers: [] }, mode: 'first', choices: [], plan: null }

describe('progress', () => {
  it('round-trips a snapshot', () => {
    const s = fakeStorage()
    saveProgress(s, snap)
    expect(loadProgress(s)).toEqual(snap)
  })
  it('clear removes it', () => {
    const s = fakeStorage()
    saveProgress(s, snap)
    clearProgress(s)
    expect(loadProgress(s)).toBeNull()
  })
  it('rejects junk, wrong version, non-round screens', () => {
    const s = fakeStorage()
    s.setItem(PROGRESS_KEY, 'not json')
    expect(loadProgress(s)).toBeNull()
    s.setItem(PROGRESS_KEY, JSON.stringify({ v: 2, ...snap }))
    expect(loadProgress(s)).toBeNull()
    s.setItem(PROGRESS_KEY, JSON.stringify({ v: 1, ...snap, screen: 'start' }))
    expect(loadProgress(s)).toBeNull()
    s.setItem(PROGRESS_KEY, JSON.stringify({ v: 1, ...snap, screen: 'plan' }))
    expect(loadProgress(s)).toBeNull()
  })
  it('never throws on broken storage', () => {
    expect(() => saveProgress(boom, snap)).not.toThrow()
    expect(loadProgress(boom)).toBeNull()
    expect(() => clearProgress(boom)).not.toThrow()
  })
})
