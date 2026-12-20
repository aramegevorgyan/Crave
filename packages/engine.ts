import {
  recipeTypes,
  amd,
  places,
  input,
  labels,
  type Match,
  type Context,
  type Catalog,
  type Restaurant,
} from './model'
export const weights = [0.3, 0.25, 0.2, 0.15, 0.1]
export function distance(a: number[], b: number[]) {
  const rad = Math.PI / 180
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a[0] - b[0]) * rad) / 2) ** 2 +
            Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((a[1] - b[1]) * rad) / 2) ** 2
        )
      )
    )
  )
}
export function isOpen(r: Restaurant, now: number) {
  const hr = new Date(now + 14400000).getUTCHours()
  return r.active && hr >= r.open && hr < r.close
}
export function rank(data: Catalog, raw: Context, now = Date.now(), w = weights): Match[] {
  const c = input.parse(raw),
    loc = c.coords || places.Yerevan
  return data.meals
    .flatMap((m) => {
      const r = data.restaurants.find((v) => v.id === m.rid)
      if (
        !r ||
        !isOpen(r, now) ||
        !m.available ||
        (c.mealTypes?.length &&
          !c.mealTypes.some((t) => (m.mealTypes ?? recipeTypes(m.photo)).includes(t))) ||
        !m.price ||
        !m.prep ||
        !r.coords ||
        c.exclude?.includes(m.id) ||
        c.excludeCuisine?.includes(r.cuisine)
      )
        return []
      const km = distance(loc, r.coords),
        minutes = Math.ceil(km * 15) + m.prep
      if (
        (c.budget && m.price > c.budget) ||
        (c.distance && km > c.distance) ||
        (c.time && minutes > c.time) ||
        (c.method && c.method !== 'Either' && r.method !== 'Either' && r.method !== c.method)
      )
        return []
      if (
        (c.allergens?.length || c.diet?.some((x) => x.endsWith('-free'))) &&
        (!m.verified || !m.allergens)
      )
        return []
      if (
        c.diet?.some((t) => !m.diet?.includes(t)) ||
        c.allergens?.some((t) => m.allergens.includes(t)) ||
        c.avoid?.some(
          (t) =>
            !m.ingredients?.length ||
            m.ingredients.join(' ').toLowerCase().includes(t.toLowerCase())
        )
      )
        return []
      const hits =
        c.cravings?.filter((t) =>
          t === 'Something new' ? !c.seen?.includes(m.id) : m.tags.includes(t)
        ) || []
      const parts = [
        c.cravings?.length ? hits.length / c.cravings.length : null,
        c.budget ? 1 - m.price / c.budget : null,
        c.time ? 1 - minutes / c.time : null,
        c.distance ? 1 - km / c.distance : null,
        c.disliked?.includes(m.id)
          ? 0
          : c.liked?.includes(m.id) ||
              c.favoritePlaces?.includes(r.id) ||
              c.cuisines?.includes(r.cuisine)
            ? 1
            : c.cuisines?.length ||
                c.liked?.length ||
                c.disliked?.length ||
                c.favoritePlaces?.length
              ? 0.35
              : null,
      ]
      let sum = 0,
        total = 0
      parts.forEach((v, i) => {
        if (v !== null) {
          sum += v * w[i]
          total += w[i]
        }
      })
      const reason =
        [
          hits.length ? 'Matches ' + hits.map((t) => t.toLowerCase()).join(' and ') : '',
          c.diet?.length ? 'Listed as ' + c.diet.join(', ').toLowerCase() : '',
          c.budget ? 'Within ' + amd(c.budget) : '',
          c.time ? 'Fits your ' + c.time + ' min estimate' : '',
          c.cuisines?.includes(r.cuisine) ? r.cuisine + ' cuisine' : '',
          c.distance ? 'Within ' + c.distance + ' km' : '',
          c.liked?.includes(m.id) ? 'A previous favorite' : '',
        ]
          .filter(Boolean)
          .join(' · ') ||
        r.cuisine + ' cooking, ' + m.prep + ' min prep, ' + km.toFixed(1) + ' km away'
      return [{ meal: m, restaurant: r, km, minutes, reason, score: total ? sum / total : 1 }]
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.km - b.km ||
        a.minutes - b.minutes ||
        a.meal.id.localeCompare(b.meal.id)
    )
}
export function diverse(all: Match[], limit = 3) {
  const result: Match[] = [],
    rest = all.slice()
  while (rest.length && result.length < limit) {
    const value = (a: Match) =>
      a.score -
      (result.some((b) => b.meal.photo === a.meal.photo) ? 0.25 : 0) -
      (result.some((b) => b.restaurant.id === a.restaurant.id) ? 0.13 : 0) -
      (result.some((b) => b.restaurant.cuisine === a.restaurant.cuisine) ? 0.06 : 0)
    rest.sort((a, b) => value(b) - value(a))
    result.push(rest.shift()!)
  }
  return result
}
export function refine(c: Context, m: Match, reason: string, ingredient?: string): Context {
  const add = (a: string[] | undefined, x: string) => [...new Set([...(a || []), x])]
  const extra: Context[] = [
    { budget: Math.min(c.budget || 1e6, m.meal.price - 1) },
    { distance: Math.max(0.000001, m.km - 0.000001) },
    { time: Math.max(1, m.minutes - 1) },
    { cravings: ['Light'] },
    { cravings: ['Filling'] },
    {},
    {},
    { avoid: ingredient ? add(c.avoid, ingredient) : c.avoid },
    { excludeCuisine: add(c.excludeCuisine, m.restaurant.cuisine) },
  ]
  return input.parse({ ...c, ...extra[labels.indexOf(reason)], exclude: add(c.exclude, m.meal.id) })
}
export function shared(data: Catalog, people: Context[], now = Date.now()) {
  if (!people.length) return []
  const lists = people.map((c) => new Map(rank(data, c, now).map((m) => [m.meal.id, m])))
  return diverse(
    [...lists[0].values()]
      .filter((m) => lists.every((l) => l.has(m.meal.id)))
      .map((m) => {
        const scores = lists.map((l) => l.get(m.meal.id)!.score)
        return {
          ...m,
          score:
            0.5 * Math.min(...scores) + (0.5 * scores.reduce((a, b) => a + b, 0)) / scores.length,
          reason: 'Fits every submitted set of requirements.',
        }
      })
      .sort((a, b) => b.score - a.score)
  )
}
