import { describe, it, expect } from 'vitest'
import { bracket, decide, dishes, round, settings } from '../packages/tournament'
import { places } from '../packages/model'
import { seed } from '../data/seed'

const lunch = Date.parse('2026-12-16T08:00Z')
const pool = dishes(seed(), settings(), places.Yerevan, lunch)
describe('Binary choice', () => {
  it('compares distinct dishes and lets every entrant win, even with byes', () => {
    expect(pool.size).toBe(16)
    for (let n = 2; n <= 16; n++) {
      const entrants = Array.from(pool.keys()).slice(0, n)
      for (const target of entrants) {
        let state = round(entrants)
        for (let k = 0; k < n - 1; k++) {
          expect(state.pairs.length).toBeGreaterThanOrEqual(2)
          state = decide(state, state.pairs[1] === target ? target : state.pairs[0])
        }
        expect(state.winner).toBe(target)
      }
    }
  })
  it('plays four rounds in full mode and keeps history immutable', () => {
    let state = bracket(pool, 16, () => 0.28)
    const initial = structuredClone(state)
    const stages: string[] = []
    const saved = state
    while (!state.winner) {
      stages.push(state.stage)
      state = decide(state, state.pairs[1])
    }
    expect(stages).toEqual([
      ...Array(8).fill('Round 1'),
      ...Array(4).fill('Quarterfinals'),
      'Semifinals',
      'Semifinals',
      'Final',
    ])
    expect(saved).toEqual(initial)
    expect(bracket(pool, 4).pairs).toHaveLength(4)
    expect(bracket(pool, 8).pairs).toHaveLength(8)
  })
  it('drops both rejected dishes, and never automatically accepts a survivor', () => {
    const a = round(['a', 'b', 'c', 'd'])
    expect(() => decide(a, 'd')).toThrow()
    const b = decide(a, null)
    expect(b.pairs).toEqual(['c', 'd'])
    expect(decide(b, 'c').winner).toBe('c')
    const single = decide(decide(a, 'a'), null)
    expect(single.winner).toBeUndefined()
    expect(single.pairs).toEqual(['a'])
    expect(decide(single, 'a').winner).toBe('a')
    expect(decide(b, null)).toEqual(round([]))
    expect(decide(round(['a', 'b']), null)).toEqual(round([]))
  })
  it('filters every offer before grouping, including restrictions, table support and category', () => {
    const prefs = settings({
      budget: 2500,
      time: 30,
      distance: 1.5,
      allergens: ['Gluten'],
      diet: ['Vegetarian'],
      avoid: ['egg'],
      party: 3,
    })
    prefs.exclude = ['Desserts']
    prefs.bookable = true
    const filtered = dishes(seed(), prefs, places.Yerevan, lunch)
    expect(filtered.size).toBeGreaterThan(1)
    for (const { offers, category } of filtered.values()) {
      expect(category).not.toBe('Desserts')
      for (const { meal: m, restaurant: r, minutes, km } of offers) {
        expect(m.price <= 2500 && minutes <= 30 && km <= 1.5 && m.verified).toBe(true)
        expect(m.diet).toContain('Vegetarian')
        expect(m.allergens).not.toContain('Gluten')
        expect(m.ingredients).not.toContain('egg')
        expect(r.method !== 'Takeaway' && r.capacity >= 3).toBe(true)
      }
    }
    prefs.include = ['Soups']
    expect(dishes(seed(), prefs, places.Yerevan, lunch).size).toBe(1)
    prefs.context.budget = 1
    expect(dishes(seed(), prefs, places.Yerevan, lunch).size).toBe(0)
  })
})
