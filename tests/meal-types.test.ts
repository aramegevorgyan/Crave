import { describe, expect, it } from 'vitest'
import { seed } from '../data/seed'
import { rank, shared } from '../packages/engine'
import { input, mealTypes, places } from '../packages/model'
import { settings, dishes } from '../packages/tournament'
const lunch = Date.parse('2026-12-16T08:00:00Z')
const catalog = seed()
describe('Meal type selection', () => {
  it('supports each type and falls back for untagged legacy records', () => {
    const old = { ...catalog, meals: catalog.meals.map((m) => ({ ...m, mealTypes: undefined })) }
    for (const type of mealTypes) {
      const tagged = rank(catalog, { mealTypes: [type] }, lunch)
      expect(tagged.length).toBeGreaterThan(0)
      expect(tagged.every((x) => x.meal.mealTypes?.includes(type))).toBe(true)
      expect(rank(old, { mealTypes: [type] }, lunch).map((x) => x.meal.id)).toEqual(
        tagged.map((x) => x.meal.id)
      )
    }
    expect(input.safeParse({ mealTypes: ['None'] }).success).toBe(false)
  })
  it('unions types but intersects them with hard limits', () => {
    const a = rank(
      catalog,
      { mealTypes: ['Dessert', 'Dinner'], budget: 2200, diet: ['Vegetarian'] },
      lunch
    )
    expect(a.some((x) => x.meal.mealTypes?.includes('Dinner'))).toBe(true)
    expect(a.some((x) => x.meal.mealTypes?.includes('Dessert'))).toBe(true)
    expect(a.every((x) => x.meal.price <= 2200 && x.meal.diet.includes('Vegetarian'))).toBe(true)
    expect(rank(catalog, { mealTypes: [] }, lunch)).toEqual(rank(catalog, {}, lunch))
  })
  it('keeps the tournament and shared suggestions inside the requested types', () => {
    const pool = dishes(catalog, settings({ mealTypes: ['Dessert'] }), places.Yerevan, lunch)
    expect(pool.size).toBe(2)
    expect([...pool.values()].every((d) => d.category === 'Desserts')).toBe(true)
    expect(
      shared(catalog, [{ mealTypes: ['Dinner'] }, { mealTypes: ['Dessert'] }], lunch)
    ).toHaveLength(0)
  })
})
