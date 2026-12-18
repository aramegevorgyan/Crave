import { rank, diverse } from './engine'
import type { Catalog, Context, Match } from './model'

export const categories = [
  'Bowls',
  'Wraps',
  'Pizza',
  'Pasta',
  'Grill',
  'Soups',
  'Burgers',
  'Sides',
  'Salads',
  'Rice',
  'Dumplings',
  'Sushi',
  'Noodles',
  'Desserts',
  'Toast',
]
export type Settings = {
  size: 4 | 8 | 16
  context: Context
  include: string[]
  exclude: string[]
  bookable: boolean
}
export const settings = (context: Context = {}): Settings => ({
  size: 16,
  context,
  include: [],
  exclude: [],
  bookable: false,
})
export type Dish = { name: string; category: string; offers: Match[] }

// The demo catalog uses a fixed recipe photo index and adds a garnish to some names.
// Keep each vendor's actual ingredients, price, diet and travel time separate.
export function dishes(
  catalog: Catalog,
  prefs: Settings,
  coords: [number, number],
  now = Date.now()
) {
  const groups = new Map<string, Dish>()
  for (const offer of rank(catalog, { ...prefs.context, coords }, now)) {
    const { meal, restaurant: r } = offer
    if (
      prefs.bookable &&
      (r.method === 'Takeaway' || r.mode === 'External' || r.capacity < (prefs.context.party || 1))
    )
      continue
    const category = categories[meal.photo === 14 ? 13 : meal.photo === 15 ? 14 : meal.photo]
    if (
      prefs.exclude.includes(category) ||
      (prefs.include.length && !prefs.include.includes(category))
    )
      continue
    const name = meal.name.replace(
      / with (basil|sumac|parsley|lemon zest|paprika|vanilla|orange zest|cherry|cinnamon|raspberry)$/i,
      ''
    )
    const key = name.trim().toLowerCase()
    if (!groups.has(key)) groups.set(key, { name, category, offers: [] })
    groups.get(key)!.offers.push(offer)
  }
  return groups
}
export type Round = { pairs: string[]; next: string[]; stage: string; winner?: string }
export function round(ids: string[]): Round {
  // Give any byes in the first round so later rounds have a power of two entrants.
  const slots = 2 ** Math.ceil(Math.log2(ids.length || 1))
  const playing = ids.length <= 1 ? ids.length : 2 * (ids.length - slots / 2)
  const stage =
    slots > 8
      ? 'Round 1'
      : slots === 8
        ? 'Quarterfinals'
        : slots === 4
          ? 'Semifinals'
          : slots === 2
            ? 'Final'
            : ''
  return { pairs: ids.slice(0, playing), next: ids.slice(playing), stage }
}
export function bracket(pool: Map<string, Dish>, size: Settings['size'], random = Math.random) {
  const ids = new Map([...pool].map(([key, d]) => [d.offers[0].meal.id, key]))
  const selected = diverse(
    [...pool.values()].map((d) => d.offers[0]),
    size
  ).map((m) => ids.get(m.meal.id)!)
  for (let i = selected.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[selected[i], selected[j]] = [selected[j], selected[i]]
  }
  return round(selected)
}
export function decide(state: Round, pick: string | null): Round {
  if (
    state.winner ||
    !state.pairs.length ||
    (pick !== null && !state.pairs.slice(0, 2).includes(pick))
  )
    throw Error('Choose a displayed dish')
  const pairs = state.pairs.slice(2)
  const next = pick === null ? state.next : [...state.next, pick]
  if (pairs.length) return { ...state, pairs, next }
  // Rejecting both can leave a single survivor. Let the player confirm it.
  if (next.length === 1 && pick !== null) return { pairs: [], next: [], stage: '', winner: pick }
  return round(next)
}
