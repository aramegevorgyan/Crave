import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const cfg = Object.fromEntries(
  readFileSync('apps/web/.env.production.local', 'utf8')
    .trim()
    .split('\n')
    .map((l) => l.split('='))
)
const guest = randomUUID(),
  server = cfg.NEXT_PUBLIC_API
async function request(path, body) {
  const started = Date.now(),
    r = await fetch(server + path, {
      headers: { 'x-guest': guest, 'content-type': 'application/json' },
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    })
  const data = await r.json()
  console.log(
    path.split('/').slice(0, 2).join('/'),
    r.status,
    Date.now() - started,
    'ms',
    data.error || ''
  )
  if (!r.ok) throw Error('Smoke test failed')
  return data
}
const c = await request('/catalog')
console.log(c.restaurants.length, c.meals.length)
const a = await request('/recommendations', {
  context: { budget: 3000, diet: ['Vegetarian'] },
  quick: false,
})
if (
  !a.matches.length ||
  a.matches.some((m) => m.meal.price > 3000 || !m.meal.diet.includes('Vegetarian'))
)
  throw Error('Filter mismatch')
const cheaper = await request('/recommendations/' + a.id + '/refine', {
  meal: a.matches[0].meal.id,
  reason: 'Too expensive',
})
if (cheaper.matches.some((m) => m.meal.price >= a.matches[0].meal.price))
  throw Error('Refinement failed')
const another = await request('/recommendations', {
  context: { budget: 3000, diet: ['Vegetarian'] },
  quick: true,
})
const b = await request('/recommendations/' + another.id + '/refine', {
  meal: another.matches[0].meal.id,
  reason: 'I want something different',
})
if (!b.matches.length || b.matches[0].meal.id === another.matches[0].meal.id)
  throw Error('No replacement')
await request('/recommendations/' + another.id + '/select', { meal: b.matches[0].meal.id })
const denied = await fetch(server + '/me', { headers: { 'x-guest': guest } })
if (denied.status !== 401) throw Error('Guest account access must fail')
console.log('Guest blocked from /me')
