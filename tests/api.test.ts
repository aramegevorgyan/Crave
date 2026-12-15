import { expect, it } from 'vitest'
import { service, type Identity } from '../backend/api'
import { Local } from '../backend/store'
import { ydate } from '../packages/model'
import { randomUUID } from 'node:crypto'
function fixture() {
  const store = new Local(),
    api = service(store)
  const ask = (path: string, body?: any, uid = 'guest', method = body ? 'POST' : 'GET') =>
    api({
      path,
      method,
      body,
      user: {
        uid,
        role:
          uid === 'guest'
            ? 'guest'
            : uid === 'manager'
              ? 'manager'
              : uid === 'admin'
                ? 'admin'
                : 'customer',
        rid: uid === 'manager' ? 'r0' : undefined,
      },
    })
  return { ask, store }
}
const request = () => ({
  rid: 'r0',
  date: ydate(Date.now() + 86400000),
  time: '12:00',
  guests: 4,
  contact: 'demo@example.org',
  key: randomUUID(),
})
it('enforces validation and resource ownership', async () => {
  const { ask } = fixture()
  expect((await ask('/recommendations', { context: { budget: 0 } })).status).toBe(400)
  expect((await ask('/reservations', request())).status).toBe(401)
  expect((await ask('/admin', undefined, 'manager')).status).toBe(403)
  expect((await ask('/manage/r1/bookings', undefined, 'manager')).status).toBe(403)
  const r = await ask('/recommendations', { context: {}, quick: true })
  expect(r.body.matches.length).toBe(1)
  expect((await ask('/recommendations/' + r.body.id, undefined, 'other')).status).toBe(404)
})
it('deduplicates concurrent retries, releases seats once and prevents another booking for the same time', async () => {
  const { ask } = fixture(),
    b = request()
  const [x, y] = await Promise.all([ask('/reservations', b, 'a'), ask('/reservations', b, 'a')])
  expect(x.body.id).toBe(y.body.id)
  expect(x.status).toBe(200)
  expect((await ask('/reservations', { ...b, key: randomUUID(), rid: 'r1' }, 'a')).status).toBe(409)
  const cancel = '/reservations/' + x.body.id + '/cancel'
  expect((await ask(cancel, {}, 'b')).status).toBe(403)
  expect((await ask(cancel, {}, 'a')).body.status).toBe('Cancelled')
  expect((await ask(cancel, {}, 'a')).status).toBe(409)
  expect((await ask('/reservations', request(), 'b')).status).toBe(200)
})
it('cannot oversell six seats', async () => {
  const { ask } = fixture()
  const replies = await Promise.all(
    ['a', 'b', 'c'].map((uid) => ask('/reservations', request(), uid))
  )
  expect(replies.map((x) => x.status).sort()).toEqual([200, 409, 409])
})
it('persists profile choices without coordinates', async () => {
  const { ask } = fixture()
  await ask(
    '/me/preferences',
    { preferences: { budget: 3000, coords: [40, 45] }, personalize: true, language: 'en' },
    'a',
    'PUT'
  )
  expect((await ask('/me/preferences', undefined, 'a')).body).toEqual({ budget: 3000 })
  expect((await ask('/me/preferences', undefined, 'b')).body).toEqual({})
})
it('requires invites, hides member data, enforces owner and expiry', async () => {
  const { ask, store } = fixture()
  const id = (await ask('/groups', {}, 'a')).body.id,
    url = '/groups/' + id
  expect((await ask(url, undefined, 'b')).status).toBe(403)
  await ask(url + '/join', {}, 'b')
  await ask(url + '/preferences', { budget: 4567 }, 'a')
  const v = await ask(url + '/preferences', { diet: ['Vegan'] }, 'b')
  expect(JSON.stringify(v)).not.toContain('"budget"')
  expect(v.body.options).toHaveLength(3)
  const meal = v.body.options[0].meal.id
  expect((await ask(url + '/vote', { meal }, 'b')).body.ownVote).toBe(meal)
  expect((await ask(url + '/finalize', { meal }, 'b')).status).toBe(403)
  expect((await ask(url + '/finalize', { meal }, 'a')).body.final).toBe(meal)
  store.records['groups|' + id].ttl = 1
  expect((await ask(url, undefined, 'a')).status).toBe(404)
})
it('separates datasets and rejects sensitive analytics fields', async () => {
  const { ask } = fixture(),
    e = { session: randomUUID(), kind: 'started', condition: 'A' }
  expect((await ask('/analytics/events', { ...e, coords: [1, 2] })).status).toBe(400)
  await ask('/analytics/events', e)
  expect((await ask('/admin/analytics', undefined, 'admin')).body.metrics.Sessions).toBe(0)
  expect(
    (await ask('/admin/analytics?condition=A', undefined, 'admin')).body.metrics.Sessions
  ).toBe(1)
})
it('returns a redacted failure when storage fails', async () => {
  const { ask, store } = fixture()
  store.list = async () => {
    throw Error('private detail')
  }
  const r = await ask('/catalog')
  expect(r.status).toBe(500)
  expect(r.body.error).not.toContain('private detail')
})
