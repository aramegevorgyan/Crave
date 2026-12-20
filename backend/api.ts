import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  input,
  mealSchema,
  labels,
  stamp,
  ydate,
  type Context,
  type Catalog,
  type Match,
} from '../packages/model'
import { rank, refine, diverse, shared } from '../packages/engine'
import { events, metrics, type EventData } from '../packages/metrics'
import { seed } from '../data/seed'
import { row, Conflict, type Store } from './store'
import { Problem, book, updateBooking, status, slots, ensure, digest } from './booking'
export type Identity = {
  uid: string
  role: 'guest' | 'customer' | 'manager' | 'admin'
  email?: string
  rid?: string
  deleteAccount?: () => Promise<void>
}
export type Request = { method: string; path: string; body?: any; user: Identity }
const expires = (days: number) => Math.floor(Date.now() / 1000 + days * 86400)
const json = (v: any) => JSON.parse(JSON.stringify(v))
export function service(db: Store, base = seed()) {
  async function catalog(): Promise<Catalog> {
    const data = structuredClone(base)
    for (const { data: entry } of await db.list('catalog')) {
      data.restaurants = data.restaurants.map((r) =>
        r.id === entry.restaurant.id ? entry.restaurant : r
      )
      data.meals = [...data.meals.filter((m) => m.rid !== entry.restaurant.id), ...entry.meals]
    }
    return data
  }
  async function dispatch({ method, path, body = {}, user }: Request): Promise<any> {
    const url = new URL(path, 'http://localhost'),
      query = url.searchParams,
      [area, id, op] = url.pathname.slice(1).split('/'),
      get = method === 'GET',
      post = method === 'POST',
      put = method === 'PUT',
      del = method === 'DELETE'
    const { uid, role } = user,
      admin = role === 'admin',
      signed = role !== 'guest',
      staff = (rid: string) => admin || (role === 'manager' && user.rid === rid)
    const audit = (action: string) =>
      row('audit', randomUUID(), { action, actor: uid, at: new Date().toISOString() }, expires(90))
    const profile = async () =>
      (await db.read('profiles', uid)) ||
      row('profiles', uid, {
        preferences: {},
        favorites: [],
        history: [],
        feedback: [],
        personalize: false,
        role,
        language: 'en',
        created: new Date().toISOString(),
      })
    if (signed && user.deleteAccount && (await db.read('deleted', uid)))
      throw new Problem(401, 'Account deleted. Please sign in again.')
    if (signed && role !== 'admin' && (await db.read('blocked', uid))?.data)
      throw new Problem(403, 'Account suspended. Contact the study coordinator.')
    if (area === 'health' && get) return { ok: true, mode: 'Demonstration' }
    if (area === 'me') {
      ensure(signed, 'Please sign in to use your account.', 401)
      const p = await profile(),
        d = p.data
      if (get && id === 'reservations')
        return (await db.list('books#' + uid)).map(({ data: b }) => ({ ...b, status: status(b) }))
      if (get && ['favorites', 'preferences', 'history'].includes(id)) return d[id]
      if (get && !id) {
        if (!p.v || d.role !== role) {
          d.role = role
          await db.commit(p)
        }
        return { ...d, uid, email: user.email, rid: user.rid, role }
      }
      if (post && id === 'history') {
        const m = (await catalog()).meals.find((m) => m.id === body.meal)
        ensure(m, 'Meal not found.', 404)
        d.history = [{ id: m.id, shown: [m.id], at: Date.now() }, ...d.history].slice(0, 50)
      } else if (put && id === 'preferences') {
        const { preferences, personalize, language } = z
          .object({ preferences: input, personalize: z.boolean(), language: z.enum(['en', 'hy']) })
          .parse(body)
        const { coords, exclude, excludeCuisine, seen, liked, disliked, favoritePlaces, ...clean } =
          preferences
        Object.assign(d, { preferences: clean, personalize, language })
      } else if (id === 'favorites' && (post || del)) {
        const key = z
          .string()
          .regex(/^r\d+(?:m[\w-]+)?$/)
          .max(50)
          .parse(post ? body.id : op)
        d.favorites = post
          ? [...new Set([...d.favorites, key])].slice(-300)
          : d.favorites.filter((s: string) => s !== key)
      } else if (del && !id) {
        const list = await db.list('books#' + uid)
        ensure(
          !list.some((x) => ['Confirmed', 'Pending'].includes(status(x.data))),
          'Cancel upcoming reservations before deleting your account.',
          409
        )
        for (const { data: b } of list) {
          const copies = await Promise.all(
            ['booking', 'venue#' + b.rid, 'oversight', 'books#' + uid].map((k) => db.read(k, b.id))
          )
          await db.commit(...copies.flatMap((c) => (c ? [{ ...c, remove: true }] : [])))
        }
        const links = await db.list('sessions#' + uid)
        for (const link of links) await db.commit({ ...link, remove: true })
        if (p.v) await db.commit({ ...p, remove: true })
        if (user.deleteAccount) {
          await user.deleteAccount()
          await db.commit(row('deleted', uid, true, expires(1)))
        }
        return { deleted: true }
      } else throw new Problem(405, 'This change is not supported.')
      d.updated = new Date().toISOString()
      await db.commit(p)
      return { ...d, role, uid, rid: user.rid, email: user.email }
    }
    if (area === 'feedback' && post) {
      const v = z
        .object({
          meal: z.string().max(50),
          rating: z.int().min(1).max(4),
          reason: z
            .enum([
              'Taste',
              'Price',
              'Distance',
              'Waiting time',
              'Portion size',
              'Dietary mismatch',
              'Other',
              '',
            ])
            .default(''),
        })
        .parse(body)
      const entry = row('feedback', randomUUID(), v, expires(90))
      if (signed) {
        const p = await profile()
        p.data.feedback = [v, ...p.data.feedback.filter((f: any) => f.meal !== v.meal)].slice(0, 50)
        await db.commit(p, entry)
      } else await db.commit(entry)
      return { saved: true }
    }
    if (area === 'analytics' && id === 'events' && post) {
      const v = z
        .object({
          session: z.uuid(),
          kind: z.enum(events),
          condition: z.enum(['A', 'B', 'demo']),
          rating: z.array(z.int().min(1).max(5)).max(10).optional(),
          order: z.enum(['AB', 'BA']).optional(),
          study: z.uuid().optional(),
          mode: z.enum(['browse', 'quick', 'guided', 'shortcut', 'group', 'game']).optional(),
          task: z.int().min(1).max(10).optional(),
        })
        .strict()
        .parse(body)
      ensure(
        v.kind === 'sus'
          ? v.rating?.length === 10
          : v.kind === 'ratings'
            ? v.rating?.length === 4
            : !v.rating,
        'Check the rating fields.',
        400
      )
      await db.commit(
        row('events#' + v.condition, randomUUID(), { ...v, time: Date.now() }, expires(90))
      )
      return { saved: true }
    }
    if (area === 'reservations' || area === 'bookings') {
      ensure(signed, 'Sign in to manage bookings.', 401)
      if (post && !id) {
        const r = (await catalog()).restaurants.find((r) => r.id === body.rid)
        ensure(r, 'Select a restaurant.', 404)
        return book(db, uid, r, body)
      }
      if (get) {
        const b = (await db.read('booking', id))?.data
        ensure(b && (b.uid === uid || staff(b.rid)))
        return { ...b, status: status(b) }
      }
      if (post && op === 'cancel') return updateBooking(db, id, uid, 'Cancelled', staff)
    }
    if (area === 'admin') {
      ensure(admin)
      if (get && id === 'analytics') {
        const condition = z.enum(['A', 'B', 'demo']).parse(query.get('condition') || 'demo')
        const from = z.iso.date().parse(query.get('from') || '2000-01-01'),
          to = z.iso.date().parse(query.get('to') || ydate())
        const log: EventData[] = (await db.list('events#' + condition))
          .map((r) => r.data)
          .filter((e) => ydate(e.time) >= from && ydate(e.time) <= to)
        return { metrics: metrics(log), events: log }
      }
      if (get && !id)
        return {
          audit: (await db.list('audit'))
            .map((r) => r.data)
            .sort((a, b) => b.at.localeCompare(a.at))
            .slice(0, 100),
          users: (await db.list('profiles')).map((p) => ({ id: p.sk, role: p.data.role })),
          blocked: (await db.list('blocked')).filter((x) => x.data).map((x) => x.sk),
          feedback: (await db.list('feedback')).map((r) => r.data),
          bookings: (await db.list('oversight')).map((r) => ({
            ...r.data,
            contact: undefined,
            status: status(r.data),
          })),
        }
      if (put && id === 'users') {
        const target = z.string().min(1).max(80).parse(body.uid)
        ensure(target !== uid)
        const blocked = (await db.read('blocked', target)) || row('blocked', target, false)
        blocked.data = z.boolean().parse(body.blocked)
        await db.commit(blocked, audit('User access ' + target + ' ' + blocked.data))
        return { saved: true }
      }
      if (post && id === 'reset') {
        const all = await db.list('catalog')
        await db.commit(...all.map((r) => ({ ...r, remove: true })), audit('Reset demo catalog'))
        return { saved: true }
      }
    }
    if (area === 'manage') {
      ensure(id && staff(id))
      if (op === 'bookings' && post)
        return updateBooking(
          db,
          z.string().parse(body.id),
          uid,
          z.enum(['Confirmed', 'Declined', 'Cancelled']).parse(body.status),
          (rid) => rid === id && staff(rid),
          audit('Booking ' + body.status + ' at ' + id)
        )
      if (op === 'bookings' && get)
        return (await db.list('venue#' + id)).map((r) => ({ ...r.data, status: status(r.data) }))
      const data = await catalog(),
        r = data.restaurants.find((v) => v.id === id)
      ensure(r, 'Restaurant not found.', 404)
      const edit =
        (await db.read('catalog', id)) ||
        row('catalog', id, { restaurant: r, meals: data.meals.filter((m) => m.rid === id) })
      const venue = edit.data.restaurant
      if (op === 'slot' && put) {
        const v = z
          .object({ date: z.iso.date(), time: z.string(), capacity: z.int().min(0).max(100) })
          .parse(body)
        ensure(slots(venue, v.date).includes(v.time), 'Invalid opening time.', 400)
        const pk = 'slots#' + id + v.date,
          s =
            (await db.read(pk, v.time)) ||
            row(pk, v.time, { used: 0 }, stamp(v.date, v.time) / 1000 + 86400)
        ensure(s.data.used <= v.capacity, 'Capacity cannot be below existing bookings.', 409)
        s.data.capacity = v.capacity
        await db.commit(s, { ...edit, check: true }, audit('Slot updated at ' + id))
        return { saved: true }
      }
      if (op === 'meal' && put) {
        const m = mealSchema.parse(body)
        ensure(m.rid === id && m.id.startsWith(id + 'm') && /^r\d+m[\w-]+$/.test(m.id))
        m.updated = ydate()
        const original = edit.data.meals.find((v: any) => v.id === m.id)
        ensure(
          !m.verified ||
            admin ||
            (original?.verified &&
              ['ingredients', 'allergens', 'diet', 'name'].every(
                (k) => JSON.stringify(original[k]) === JSON.stringify((m as any)[k])
              )),
          'Changes require allergen review.',
          400
        )
        ensure(
          !(
            (m.diet.includes('Gluten-free') && m.allergens.includes('Gluten')) ||
            (m.diet.includes('Dairy-free') && m.allergens.includes('Milk')) ||
            (m.diet.includes('Vegan') &&
              m.allergens.some((a) => ['Fish', 'Milk', 'Shellfish', 'Eggs'].includes(a)))
          ),
          'Check dietary tags against the declared allergens.',
          400
        )
        edit.data.meals = [...edit.data.meals.filter((v: any) => v.id !== m.id), m]
      } else if (put && !op) {
        const v = z
          .object({
            name: z.string().trim().min(2).max(65),
            description: z.string().max(350),
            address: z.string().min(3).max(100),
            open: z.int().min(0).max(23),
            close: z.int().min(1).max(24),
            capacity: z.int().min(0).max(100),
            method: z.enum(['Either', 'Dine in', 'Takeaway']),
            contact: z.string().max(100),
          })
          .parse(body)
        ensure(v.open < v.close, 'Closing time must follow opening time.', 400)
        Object.assign(venue, v, { updated: ydate() })
        if (admin) {
          venue.active = z.boolean().parse(body.active)
          venue.mode = z.enum(['Partner', 'Demo']).parse(body.mode)
          venue.approved = z.boolean().parse(body.approved ?? false)
        }
      } else throw new Problem(405, 'Check the action.')
      await db.commit(edit, audit('Updated ' + (op || 'details') + ' for ' + id))
      return { saved: true }
    }
    if (area === 'groups') {
      if (!id && post) {
        const code = randomUUID(),
          r = row('groups', code, { owner: uid, members: { [uid]: {} }, final: null }, expires(1))
        await db.commit(r)
        return { id: code }
      }
      const g = await db.read('groups', z.uuid().parse(id))
      ensure(g, 'Invitation not found or expired. Ask for a new invite.', 404)
      const { members, owner } = g.data
      if (post && op === 'join' && !members[uid]) {
        ensure(!g.data.final && Object.keys(members).length < 12, 'Group closed or full.', 409)
        members[uid] = {}
        for (const m of Object.values<any>(members)) delete m.vote
      }
      ensure(members[uid], 'Use the invite link to join first.')
      const people = Object.values<any>(members),
        person = members[uid]
      if (post && op === 'preferences') {
        ensure(!g.data.final, 'Group decision is final.', 409)
        person.context = input.parse(body)
        if (person.context.coords)
          person.context.coords = person.context.coords.map((n: number) => +n.toFixed(3))
        for (const m of people) delete m.vote
      }
      const ready = people.filter((p) => p.context).length
      const options: Match[] =
        g.data.options ||
        (ready === people.length
          ? shared(
              await catalog(),
              people.map((p) => p.context)
            )
          : [])
      if (post && (op === 'vote' || op === 'finalize')) {
        ensure(
          !g.data.final && options.some((m) => m.meal.id === body.meal),
          'Pick an available group meal.',
          409
        )
        if (op === 'finalize') {
          ensure(owner === uid)
          g.data.final = body.meal
          g.data.options = options
        } else person.vote = body.meal
      }
      if (post) await db.commit(g)
      return {
        id,
        owner: owner === uid,
        ready,
        count: people.length,
        expires: g.ttl,
        submitted: !!person.context,
        ownVote: person.vote,
        options: options.map((m) => ({
          ...m,
          km: undefined,
          minutes: undefined,
          votes: people.filter((p) => p.vote === m.meal.id).length,
        })),
        final: g.data.final,
      }
    }
    if (area === 'recommendations') {
      const pk = 'sessions#' + uid,
        key = id || randomUUID(),
        session = id ? await db.read(pk, id) : row(pk, key, {}, expires(1))
      ensure(session, 'Decision expired. Start a new search.', 404)
      const s = session.data
      if (get && id) return { ...s, id }
      if (id && post && op === 'select') {
        ensure(s.shown.includes(body.meal), 'Select a meal from this decision.', 400)
        s.selected = body.meal
        s.finished = Date.now()
        if (signed) {
          const p = await profile()
          p.data.history = [
            { id: body.meal, shown: s.shown, at: Date.now() },
            ...p.data.history,
          ].slice(0, 50)
          await db.commit(p, session)
        } else await db.commit(session)
        return { saved: true }
      }
      ensure(post && (!id || op === 'refine'), 'Invalid decision action.', 400)
      const data = await catalog()
      let c: Context
      if (!id) {
        c = input.parse(body.context)
        s.quick = z.boolean().parse(body.quick || false)
        s.started = Date.now()
        s.shown = []
        if (signed) {
          const p = (await profile()).data
          if (p.personalize) {
            c.liked = [
              ...p.favorites.filter((x: string) => x.includes('m')),
              ...p.feedback.filter((f: any) => f.rating >= 3).map((f: any) => f.meal),
            ].slice(0, 25)
            c.favoritePlaces = p.favorites.filter((x: string) => !x.includes('m')).slice(0, 25)
            c.disliked = p.feedback
              .filter((f: any) => f.rating === 1)
              .map((f: any) => f.meal)
              .slice(0, 25)
            c.seen = p.history.map((x: any) => x.id).slice(0, 25)
          }
        }
      } else {
        c = { ...s.context, coords: input.shape.coords.parse(body.coords) }
        if (!body.more) {
          const m = (s.previous || s.matches).find((m: Match) => m.meal.id === body.meal)
          ensure(m && labels.includes(body.reason), 'Select a reason for replacing this meal.', 400)
          c = refine(c, m, body.reason, body.ingredient)
        }
      }
      const ranked = rank(data, c),
        all = body.more ? ranked.filter((m) => !s.shown.includes(m.meal.id)) : ranked
      const matches = diverse(all, s.quick ? 1 : 3)
      s.shown = [...new Set<string>([...s.shown, ...matches.map((m) => m.meal.id)])]
      s.matches = matches
      s.previous = body.more ? [...(s.previous || []), ...matches].slice(-30) : matches
      s.context = { ...c, coords: undefined }
      s.more = ranked.some((m) => !s.shown.includes(m.meal.id))
      await db.commit(session)
      return { ...s, id: key }
    }
    if (get && ['restaurants', 'catalog', 'meals'].includes(area)) {
      const data = await catalog(),
        restaurant = data.restaurants.find((r) => r.id === id)
      if (area === 'catalog')
        return admin || role === 'manager'
          ? data
          : {
              restaurants: data.restaurants.filter((r) => r.active),
              meals: data.meals.filter((m) =>
                data.restaurants.some((r) => r.id === m.rid && r.active)
              ),
            }
      if (area === 'meals') {
        const meal = data.meals.find((m) => m.id === id)
        ensure(meal, 'Meal not found.', 404)
        return meal
      }
      if (!id) return data.restaurants.filter((r) => r.active)
      ensure(restaurant, 'Restaurant not found.', 404)
      if (op === 'menu') return data.meals.filter((m) => m.rid === id)
      if (op === 'availability') {
        const date = query.get('date') || ydate(),
          times = slots(restaurant, date),
          existing = await db.list('slots#' + id + date)
        return times.map((time) => {
          const s = existing.find((e) => e.sk === time)?.data
          const capacity = s?.capacity ?? restaurant.capacity
          return { time, capacity, left: Math.max(0, capacity - (s?.used || 0)) }
        })
      }
      return restaurant
    }
    throw new Problem(404, 'Page not found.')
  }
  return async (req: Request) => {
    try {
      for (let n = 0; ; n++)
        try {
          return { status: 200, body: json(await dispatch(req)) }
        } catch (e) {
          if (!(e instanceof Conflict) || n > 2) throw e
        }
    } catch (e) {
      if (e instanceof z.ZodError)
        return {
          status: 400,
          body: {
            error:
              'Please check ' + (e.issues[0].path.join(' ') || 'your input') + ' and try again.',
          },
        }
      if (e instanceof Conflict)
        return { status: 409, body: { error: 'Availability changed. Refresh and try again.' } }
      if (e instanceof Problem) return { status: e.status, body: { error: e.message } }
      console.error('Request failed', e instanceof Error ? e.name : 'unknown')
      return { status: 500, body: { error: 'Unable to save right now. Please retry.' } }
    }
  }
}
