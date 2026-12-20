import { z } from 'zod'
export const places: Record<string, [number, number]> = {
  Yerevan: [40.1777, 44.5126],
  'Republic Square': [40.1777, 44.5126],
  Kentron: [40.185, 44.515],
  'Opera House': [40.1856, 44.5145],
  Cascade: [40.191, 44.5155],
  Arabkir: [40.205, 44.499],
  Komitas: [40.206, 44.508],
  Ajapnyak: [40.196, 44.47],
  'Nor Nork': [40.201, 44.55],
  Shengavit: [40.151, 44.482],
  Erebuni: [40.156, 44.52],
  Davtashen: [40.22, 44.48],
}
// A recipe may suit several occasions. Dessert is a course, not a time of day.
export const mealTypes = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Dessert'] as const
export type MealType = (typeof mealTypes)[number]
const mains: MealType[] = ['Lunch', 'Dinner']
const recipes: Record<number, MealType[]> = {
  0: ['Breakfast', ...mains], // bowl
  1: [...mains, 'Snack'], // wrap
  2: mains,
  3: mains,
  4: mains,
  5: mains,
  6: mains,
  7: [...mains, 'Snack'], // sides
  8: [...mains, 'Snack'], // salad
  9: mains,
  10: mains,
  11: mains,
  12: mains,
  13: ['Breakfast', 'Dessert', 'Snack'], // pancakes
  14: ['Dessert', 'Snack'], // brownie
  15: ['Breakfast', 'Lunch', 'Snack'], // toast
}
// Existing stored demo offers use the recipe photo index. Explicit tags take precedence.
export const recipeTypes = (photo: number) => recipes[photo] ?? []
const types = z.array(z.enum(mealTypes)).max(mealTypes.length).optional()
export const cravings = [
  'Light',
  'Filling',
  'Spicy',
  'Sweet',
  'Fresh',
  'Comfort food',
  'Warm',
  'Healthy',
  'Familiar',
  'Something new',
]
export const diets = ['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free']
export const allergens = [
  'Milk',
  'Eggs',
  'Gluten',
  'Fish',
  'Shellfish',
  'Peanuts',
  'Tree nuts',
  'Soy',
  'Sesame',
]
export const cuisines = [
  'Armenian',
  'Mediterranean',
  'Italian',
  'American',
  'Asian',
  'Georgian',
  'Fusion',
  'Café',
]
export const words = z.array(z.string().trim().min(1).max(60)).max(25)
const opt = (max: number) => z.number().positive().max(max).optional()
export const input = z
  .object({
    mealTypes: types,
    cravings: words.optional(),
    budget: opt(1e6).refine((v) => !v || Number.isInteger(v)),
    time: opt(500),
    distance: opt(100),
    method: z.enum(['Either', 'Dine in', 'Takeaway']).optional(),
    diet: z.array(z.enum(diets)).max(4).optional(),
    allergens: z.array(z.enum(allergens)).max(9).optional(),
    avoid: words.optional(),
    cuisines: words.optional(),
    coords: z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]).optional(),
    party: z.int().min(1).max(12).optional(),
    exclude: z.array(z.string().max(60)).max(300).optional(),
    excludeCuisine: words.optional(),
    liked: words.optional(),
    disliked: words.optional(),
    seen: words.optional(),
    favoritePlaces: words.optional(),
  })
  .strict()
export type Context = z.infer<typeof input>
export const mealSchema = z.object({
  id: z.string().max(50),
  rid: z.string().max(30),
  name: z.string().trim().min(2).max(65),
  mealTypes: types,
  ingredients: words.min(1),
  tags: words,
  diet: z.array(z.enum(diets)),
  allergens: z.array(z.enum(allergens)),
  verified: z.boolean(),
  price: z.int().min(100).max(1e6),
  prep: z.int().min(1).max(180),
  photo: z.int().min(0).max(15),
  available: z.boolean(),
  description: z.string().max(350),
  updated: z.string(),
})
export type Meal = z.infer<typeof mealSchema>
export type Restaurant = {
  id: string
  name: string
  address: string
  cuisine: string
  coords: [number, number]
  open: number
  close: number
  capacity: number
  method: string
  description: string
  updated: string
  active: boolean
  mode: 'Demo' | 'Partner' | 'External'
  contact: string
}
export type Catalog = { restaurants: Restaurant[]; meals: Meal[] }
export type Match = {
  meal: Meal
  restaurant: Restaurant
  km: number
  minutes: number
  reason: string
  score: number
}
export type Booking = {
  id: string
  uid: string
  rid: string
  name: string
  contact: string
  date: string
  time: string
  guests: number
  status: string
  created: string
  mode: string
}
export const statuses = ['Pending', 'Confirmed', 'Cancelled', 'Declined', 'Completed', 'Expired']
export const ydate = (now = Date.now()) => new Date(now + 14400000).toISOString().slice(0, 10)
export const stamp = (d: string, h: string) => Date.parse(d + 'T' + h + ':00+04:00')
export const amd = (v: number) => new Intl.NumberFormat('en-US').format(v) + ' AMD'
export const labels = [
  'Too expensive',
  'Too far away',
  'Takes too long',
  'Too heavy',
  'Too light',
  'Not what I’m craving',
  'I want something different',
  'I don’t like this ingredient',
  'Show another cuisine',
]
export const susItems = [
  'I think that I would like to use this system frequently.',
  'I found the system unnecessarily complex.',
  'I thought the system was easy to use.',
  'I think that I would need the support of a technical person to be able to use this system.',
  'I found the various functions in this system were well integrated.',
  'I thought there was too much inconsistency in this system.',
  'I would imagine that most people would learn to use this system very quickly.',
  'I found the system very cumbersome to use.',
  'I felt very confident using the system.',
  'I needed to learn a lot of things before I could get going with this system.',
]
