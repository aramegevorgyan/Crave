import { type Restaurant, type Booking, stamp, ydate } from '../packages/model'
import { row, type Store, type Change } from './store'
import { createHash, randomUUID } from 'node:crypto'
import { z } from 'zod'
export class Problem extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}
export function ensure(
  test: unknown,
  msg = 'You cannot access this item.',
  status = 403
): asserts test {
  if (!test) throw new Problem(status, msg)
}
export const digest = (key: string) => createHash('sha256').update(key).digest('hex')
export const dateSchema = z.iso.date()
export const reservation = z
  .object({
    rid: z.string().max(30),
    date: dateSchema,
    time: z.iso.time({ precision: -1 }),
    guests: z.int().min(1).max(12),
    contact: z
      .string()
      .trim()
      .min(3)
      .max(100)
      .regex(/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9 ()-]{7,20})$/),
    key: z.uuid(),
  })
  .strict()
export function slots(r: Restaurant, date: string, now = Date.now()) {
  dateSchema.parse(date)
  ensure(
    date >= ydate(now) && date <= ydate(now + 30 * 86400000),
    'Select a date within the next 30 days.',
    400
  )
  return !r.active || r.method === 'Takeaway' || r.mode === 'External'
    ? []
    : Array.from(
        { length: 2 * (r.close - r.open) },
        (_, i) => String(r.open + Math.floor(i / 2)).padStart(2, '0') + ':' + (i % 2 ? '30' : '00')
      ).filter((h) => stamp(date, h) > now + 300000)
}
export function status(b: Booking, now = Date.now()) {
  const time = stamp(b.date, b.time)
  return b.status === 'Pending' && now >= time
    ? 'Expired'
    : b.status === 'Confirmed' && now >= time + 1800000
      ? 'Completed'
      : b.status
}
export function transition(b: Booking, next: string, staff: boolean) {
  const current = status(b)
  ensure(
    stamp(b.date, b.time) > Date.now() &&
      ((next === 'Cancelled' && ['Confirmed', 'Pending'].includes(current)) ||
        (staff && current === 'Pending' && ['Confirmed', 'Declined'].includes(next))),
    'This booking can no longer be changed.',
    409
  )
  return { ...b, status: next }
}
export async function book(db: Store, uid: string, r: Restaurant, body: unknown) {
  const b = reservation.parse(body),
    id = digest(uid + b.key).slice(0, 24),
    existing = await db.read('booking', id)
  if (existing) {
    ensure(
      existing.data.rid === b.rid &&
        existing.data.date === b.date &&
        existing.data.time === b.time &&
        existing.data.guests === b.guests,
      'Booking key already used.',
      409
    )
    return existing.data
  }
  const guard = await db.read('catalog', r.id)
  r = guard?.data.restaurant || r
  ensure(slots(r, b.date).includes(b.time), 'That time is unavailable. Pick another slot.', 409)
  const pk = 'slots#' + r.id + b.date,
    slot =
      (await db.read(pk, b.time)) ||
      row(pk, b.time, { used: 0 }, stamp(b.date, b.time) / 1000 + 86400)
  ensure(
    slot.data.used + b.guests <= (slot.data.capacity ?? r.capacity),
    'Not enough seats left. Pick another time.',
    409
  )
  const unique = row('lock#' + uid, b.date + b.time, id, stamp(b.date, b.time) / 1000 + 1800)
  ensure(
    !(await db.read(unique.pk, unique.sk)),
    'You already have a reservation for this time.',
    409
  )
  const data: Booking = {
    id,
    uid,
    rid: r.id,
    name: r.name,
    date: b.date,
    time: b.time,
    guests: b.guests,
    contact: b.contact,
    status: r.mode === 'Demo' ? 'Confirmed' : 'Pending',
    mode: r.mode,
    created: new Date().toISOString(),
  }
  slot.data.used += b.guests
  const ttl = stamp(b.date, b.time) / 1000 + 90 * 86400
  await db.commit(
    { ...(guard || row('catalog', r.id, null)), check: true },
    slot,
    unique,
    ...['booking', 'books#' + uid, 'venue#' + r.id, 'oversight'].map((pk) => row(pk, id, data, ttl))
  )
  return data
}
export async function updateBooking(
  db: Store,
  id: string,
  uid: string,
  next: string,
  staff: (rid: string) => boolean,
  audit?: Change
) {
  const record = await db.read('booking', id)
  ensure(record, 'Booking not found.', 404)
  const b: Booking = record.data
  ensure(b.uid === uid || staff(b.rid))
  const data = transition(b, next, staff(b.rid)),
    writes: Change[] = []
  for (const pk of ['books#' + b.uid, 'venue#' + b.rid, 'oversight']) {
    const copy = await db.read(pk, id)
    if (copy) writes.push({ ...copy, data })
  }
  if (['Declined', 'Cancelled'].includes(next)) {
    const s = await db.read('slots#' + b.rid + b.date, b.time),
      lock = await db.read('lock#' + b.uid, b.date + b.time)
    ensure(s && lock && lock.data === id, 'Availability changed. Refresh to try again.', 409)
    s.data.used -= b.guests
    writes.push(s, { ...lock, remove: true })
  }
  if (audit) writes.push(audit)
  await db.commit({ ...record, data }, ...writes)
  return data
}
export interface BookingProvider {
  availability(id: string, day: string): Promise<string[]>
  request(b: Booking, idempotencyKey: string): Promise<string>
  cancel(ref: string): Promise<void>
}
export class ExternalProvider implements BookingProvider {
  constructor(
    private url: URL,
    private token: string
  ) {
    ensure(url.protocol === 'https:' && token)
  }
  private async send(route: string, body: unknown) {
    const res = await fetch(new URL(route, this.url), {
      method: 'POST',
      headers: { authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4500),
    })
    ensure(res.ok, 'Booking provider unavailable.', 503)
    return res.json()
  }
  async availability(id: string, day: string) {
    return z.array(z.string()).parse(await this.send('/slots', { id, day }))
  }
  async request(b: Booking, idempotencyKey: string) {
    return z
      .string()
      .min(1)
      .parse((await this.send('/book', { b, idempotencyKey })).reference)
  }
  async cancel(ref: string) {
    await this.send('/cancel', { ref })
  }
}
