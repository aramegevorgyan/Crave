import { seed } from '../data/seed'
import { mkdirSync, writeFileSync } from 'node:fs'
import { mealSchema } from '../packages/model'
const data = seed()
data.meals.forEach((m) => mealSchema.parse(m))
mkdirSync('.local', { recursive: true })
writeFileSync('.local/catalog.json', JSON.stringify(data))
console.log(
  data.restaurants.length,
  'venues,',
  data.meals.length,
  'meals. Catalog overrides take precedence.'
)
