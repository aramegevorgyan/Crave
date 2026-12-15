import { describe, it, expect } from 'vitest'
import { seed } from '../data/seed'
import { rank, refine, diverse, shared, weights } from '../packages/engine'
import { metrics, sus } from '../packages/metrics'
import { labels, ydate } from '../packages/model'
import { slots, transition, status } from '../backend/booking'
const data = seed(),
  at = Date.parse('2026-12-16T08:00Z')
describe('deterministic decisions', () => {
  it('seeds reproducibly', () => {
    expect(data).toEqual(seed())
    expect(data.meals).toHaveLength(160)
    expect(data.restaurants).toHaveLength(20)
  })
  it('combines strict constraints', () => {
    const result = rank(
      data,
      {
        time: 30,
        budget: 2400,
        method: 'Takeaway',
        distance: 1.5,
        diet: ['Vegan'],
        allergens: ['Milk'],
      },
      at
    )
    expect(result.length).toBeGreaterThan(1)
    for (const m of result) {
      expect(
        m.meal.price <= 2400 &&
          m.minutes <= 30 &&
          m.km <= 1.5 &&
          m.meal.verified &&
          m.meal.diet.includes('Vegan') &&
          m.restaurant.method !== 'Dine in'
      ).toBe(true)
    }
  })
  it('fails closed on missing data', () => {
    const d = seed()
    d.meals = d.meals.slice(0, 1)
    d.meals[0].verified = false
    expect(rank(d, { allergens: ['Eggs'] }, at)).toHaveLength(0)
    d.meals[0].price = 0
    expect(rank(d, {}, at)).toHaveLength(0)
  })
  it('excludes closed and unavailable', () => {
    const d = seed()
    d.restaurants.forEach((v) => (v.close = 10))
    expect(rank(d, {}, at)).toHaveLength(0)
    expect(rank(data, {}, at).every((v) => v.meal.available)).toBe(true)
  })
  it('validates budget and excludes impossibilities', () => {
    expect(() => rank(data, { budget: -1 })).toThrow()
    expect(rank(data, { budget: 1 })).toEqual([])
    expect(rank(data, { time: 1 })).toEqual([])
  })
  it('renormalizes compatible weights and explains', () => {
    const m = rank(data, { cravings: ['Spicy'] }, at)[0]
    expect(m.score).toBe(1)
    expect(m.reason).toContain('spicy')
    expect(weights.reduce((s, n) => s + n, 0)).toBeCloseTo(1)
    expect(rank(data, { budget: 3500 }, at)[0].score).toBeCloseTo(
      1 - rank(data, { budget: 3500 }, at)[0].meal.price / 3500
    )
  })
  it('diversifies the shortlist', () => {
    const matches = diverse(rank(data, {}, at))
    expect(new Set(matches.map((m) => m.restaurant.id)).size).toBe(3)
    expect(matches).toHaveLength(3)
  })
  it('preserves constraints when rejecting', () => {
    const a = rank(data, { budget: 3000 }, at)[0],
      c = refine({ budget: 3000 }, a, labels[0])
    expect(c.budget).toBe(a.meal.price - 1)
    expect(rank(data, c, at).some((x) => x.meal.id === a.meal.id)).toBe(false)
  })
  it('never votes away a group constraint', () => {
    const group = shared(data, [{ diet: ['Vegan'] }, { cravings: ['Spicy'], budget: 2000 }], at)
    expect(group.length).toBeGreaterThan(0)
    expect(group.every((m) => m.meal.diet.includes('Vegan') && m.meal.price <= 2000)).toBe(true)
    expect(shared(data, [{}, { budget: 1 }], at)).toEqual([])
  })
  it('checks dates and booking transitions', () => {
    expect(() => slots(data.restaurants[0], '2025-01-01', at)).toThrow()
    expect(() => slots(data.restaurants[0], '2026-02-30', at)).toThrow()
    const b: any = { status: 'Pending', time: '10:00', date: ydate(Date.now() + 86400000) }
    expect(() => transition(b, 'Confirmed', false)).toThrow()
    expect(transition(b, 'Confirmed', true).status).toBe('Confirmed')
    expect(status(b, Date.now() + 3 * 86400000)).toBe('Expired')
    expect(() => transition({ ...b, status: 'Cancelled' }, 'Confirmed', true)).toThrow()
  })
  it('scores SUS on the full scale', () => {
    expect(sus([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100)
    expect(sus(Array(10).fill(3))).toBe(50)
    expect(() => sus([4])).toThrow()
  })
  it('accounts for active, idle, complete and missing values', () => {
    const v = metrics(
      [
        { session: 'a', kind: 'started', condition: 'A', time: 100 },
        { session: 'a', kind: 'completed', condition: 'A', time: 12100 },
        { session: 'b', kind: 'started', condition: 'B', time: 200 },
        { session: 'c', kind: 'started', condition: 'A', time: 1000009 },
      ],
      1000010
    )
    expect(v['Median seconds']).toBe(12)
    expect(v['Completion %']).toBe(50)
    expect(v.Active).toBe(1)
    expect(v.Confidence).toBeNull()
  })
})
