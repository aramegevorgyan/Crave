import { useState, useEffect } from 'react'
import {
  type Catalog,
  type Meal,
  type Booking,
  type Restaurant,
  allergens,
  diets,
  cravings,
  ydate,
  amd,
} from '../../../packages/model'
import { call, clean, photo, type Profile } from './client'
import { Chips, type Action } from './controls'
import { BookingList } from './account'
import { Analytics } from './research'
export function Manage({
  user,
  data,
  run,
  reload,
}: {
  user: Profile
  data: Catalog
  run: Action
  reload: () => Promise<void>
}) {
  const admin = user.role === 'admin',
    [id, select] = useState(user.rid || 'r0'),
    [tab, change] = useState(admin ? 'Overview' : 'Bookings'),
    [records, show] = useState<Booking[]>([]),
    [stats, set] = useState<any>(),
    [editing, edit] = useState<Meal>(),
    [day, date] = useState(ydate(Date.now() + 86400000)),
    [slots, times] = useState<{ time: string; capacity: number; left: number }[]>([])
  const r = data.restaurants.find((r) => r.id === id)!,
    meals = data.meals.filter((m) => m.rid === id)
  async function update() {
    if (admin) set(await call('/admin'))
    show(await call('/manage/' + id + '/bookings'))
    if (day) times(await call('/restaurants/' + id + '/availability?date=' + day))
  }
  useEffect(() => {
    run(update)
  }, [day, id, tab])
  function save(path: string, body: unknown, method = 'PUT') {
    run(async () => {
      await call(path, body, method)
      edit(undefined)
      await reload()
      await update()
    }, 'Saving…')
  }
  if (!r) return <p>Loading restaurant…</p>
  return (
    <>
      <h1>{admin ? 'Administration' : 'Restaurant manager'}</h1>
      <div className="row">
        {[
          ...(admin ? ['Overview', 'Research', 'Audit log'] : []),
          'Bookings',
          'Restaurant',
          'Menu',
          'Capacity',
        ].map((t) => (
          <button
            className="chip"
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              edit(undefined)
              change(t)
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'Research' ? (
        <Analytics run={run} />
      ) : tab === 'Audit log' ? (
        <section className="panel">
          <h2>Audit log</h2>
          {stats?.audit.length
            ? stats.audit.map((v: any, i: number) => (
                <p key={i}>
                  {new Date(v.at).toLocaleString()} · {v.action} · {v.actor.slice(0, 8)}
                </p>
              ))
            : 'No changes yet.'}
        </section>
      ) : tab === 'Overview' ? (
        stats && (
          <section className="panel">
            <h2>Platform overview</h2>
            <p>
              {stats.users.length} profiles · {data.restaurants.length} restaurants ·{' '}
              {data.meals.length} meals · {stats.bookings.length} demo bookings
            </p>
            <p>
              {stats.feedback.length} feedback responses{' '}
              {stats.feedback.length
                ? '· ' +
                  (
                    stats.feedback.reduce((s: number, f: any) => s + f.rating, 0) /
                    stats.feedback.length
                  ).toFixed(1) +
                  ' / 4'
                : ''}
            </p>
            <a
              href="https://console.aws.amazon.com/cloudwatch/home?region=eu-north-1"
              target="_blank"
              rel="noreferrer"
            >
              CloudWatch monitoring
            </a>
            <h3>User access</h3>
            {stats.users.map((v: any) => (
              <div className="row spread" key={v.id}>
                {v.id.slice(0, 12)} · {v.role}
                {v.role !== 'admin' && (
                  <button
                    className="outline"
                    onClick={() => {
                      if (confirm('Change access for this account?'))
                        save('/admin/users', { uid: v.id, blocked: !stats.blocked.includes(v.id) })
                    }}
                  >
                    {stats.blocked.includes(v.id) ? 'Restore' : 'Suspend'}
                  </button>
                )}
              </div>
            ))}
            <h3>All reservations</h3>
            <BookingList
              data={stats.bookings}
              update={(b, status) =>
                save('/manage/' + b.rid + '/bookings', { id: b.id, status }, 'POST')
              }
            />
            <button
              className="danger"
              onClick={() => {
                if (confirm('Discard all restaurant and menu changes? Bookings will be retained.'))
                  save('/admin/reset', {}, 'POST')
              }}
            >
              Reset demo catalog
            </button>
          </section>
        )
      ) : (
        <>
          {admin && (
            <label>
              Restaurant
              <select
                value={id}
                onChange={(e) => {
                  select(e.target.value)
                  edit(undefined)
                }}
              >
                {data.restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p>
            {r.name} · {meals.filter((m) => m.available).length} available dishes ·{' '}
            {records.filter((b) => b.status === 'Pending').length} requests ·{' '}
            {records.filter((b) => b.status === 'Confirmed').length} confirmed
          </p>
          {tab === 'Bookings' && (
            <BookingList
              data={records}
              manage
              update={(b, status) =>
                save('/manage/' + id + '/bookings', { id: b.id, status }, 'POST')
              }
            />
          )}
          {tab === 'Restaurant' && (
            <form
              className="panel"
              key={id}
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                save('/manage/' + id, {
                  ...r,
                  ...Object.fromEntries(f),
                  open: Number(f.get('open')),
                  close: Number(f.get('close')),
                  capacity: Number(f.get('capacity')),
                  active: f.has('active'),
                  approved: f.has('approved'),
                })
              }}
            >
              {(
                ['name', 'description', 'address', 'contact', 'open', 'close', 'capacity'] as const
              ).map((k, i) => (
                <label key={k}>
                  {
                    [
                      'Name',
                      'Description',
                      'Address',
                      'Contact',
                      'Opening hour (0–23)',
                      'Closing hour (1–24)',
                      'Default seats per half hour',
                    ][i]
                  }
                  <input required type={i >= 4 ? 'number' : 'text'} name={k} defaultValue={r[k]} />
                </label>
              ))}
              <label>
                Dining method
                <select name="method" defaultValue={r.method}>
                  {['Either', 'Takeaway', 'Dine in'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {admin && (
                <>
                  <label>
                    Simulated workflow
                    <select name="mode" defaultValue={r.mode}>
                      <option>Demo</option>
                      <option>Partner</option>
                    </select>
                  </label>
                  <label className="inline">
                    <input name="active" type="checkbox" defaultChecked={r.active} />
                    Listed in results
                  </label>
                  <label className="inline">
                    <input name="approved" type="checkbox" defaultChecked={(r as any).approved} />
                    Reviewed by administrator
                  </label>
                </>
              )}
              <button className="primary">Save restaurant</button>
            </form>
          )}
          {tab === 'Capacity' && (
            <section className="panel">
              <label>
                Day
                <input
                  type="date"
                  min={ydate()}
                  max={ydate(Date.now() + 30 * 86400000)}
                  value={day}
                  onChange={(e) => date(e.target.value)}
                />
              </label>
              {!slots.length && <p>No bookable slots.</p>}
              {slots.map((s) => (
                <form
                  key={s.time + day}
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault()
                    save('/manage/' + id + '/slot', {
                      time: s.time,
                      date: day,
                      capacity: Number(new FormData(e.currentTarget).get('capacity')),
                    })
                  }}
                >
                  <label>
                    {s.time} · {s.left} left
                    <input
                      name="capacity"
                      type="number"
                      required
                      min={s.capacity - s.left}
                      max="100"
                      defaultValue={s.capacity}
                    />
                  </label>
                  <button className="outline">Save seats</button>
                </form>
              ))}
            </section>
          )}
          {tab === 'Menu' &&
            (editing ? (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  save('/manage/' + id + '/meal', {
                    ...editing,
                    name: f.get('name'),
                    price: Number(f.get('price')),
                    prep: Number(f.get('prep')),
                    ingredients: clean(String(f.get('ingredients'))),
                    description: f.get('description'),
                    photo: Number(f.get('photo')),
                    verified: admin && f.has('verified'),
                  })
                }}
              >
                <h2>Meal details</h2>
                {(['name', 'description', 'price', 'prep', 'ingredients'] as const).map((k, i) => (
                  <label key={k}>
                    {
                      [
                        'Meal name',
                        'Description',
                        'Price in AMD',
                        'Prep minutes',
                        'Ingredients, comma separated',
                      ][i]
                    }
                    <input
                      required
                      type={i === 2 || i === 3 ? 'number' : 'text'}
                      name={k}
                      defaultValue={String(editing[k])}
                    />
                  </label>
                ))}
                <label>
                  Illustration
                  <select name="photo" defaultValue={editing.photo}>
                    {Array.from({ length: 16 }, (_, i) => (
                      <option value={i} key={i}>
                        {data.meals.find((m) => m.photo === i)?.name || i}
                      </option>
                    ))}
                  </select>
                </label>
                <Chips
                  title="Cravings"
                  items={cravings}
                  value={editing.tags}
                  change={(tags) => edit({ ...editing, tags })}
                />
                <Chips
                  title="Diet"
                  items={diets}
                  value={editing.diet}
                  change={(diet) => edit({ ...editing, diet })}
                />
                <Chips
                  title="Contains"
                  items={allergens}
                  value={editing.allergens}
                  change={(allergens) => edit({ ...editing, allergens })}
                />
                {admin ? (
                  <label className="inline">
                    <input type="checkbox" name="verified" defaultChecked={editing.verified} />
                    Reviewed simulated allergen record
                  </label>
                ) : (
                  <small>Menu edits require a fresh allergen review.</small>
                )}
                <div className="row">
                  <button className="primary">Save meal</button>
                  <button type="button" className="text" onClick={() => edit(undefined)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <section className="panel">
                <button
                  className="primary"
                  onClick={() =>
                    edit({
                      ...meals[0],
                      id: id + 'm' + crypto.randomUUID().slice(0, 8),
                      name: '',
                      description: '',
                      ingredients: [],
                      allergens: [],
                      tags: [],
                      diet: [],
                      verified: false,
                      available: false,
                    })
                  }
                >
                  Add meal
                </button>
                {meals.map((m) => (
                  <div className="row item" key={m.id}>
                    <img src={photo(m.photo)} alt="" />
                    <b>
                      {m.name} · {amd(m.price)}
                    </b>
                    <button className="text" onClick={() => edit(m)}>
                      Edit
                    </button>
                    <button
                      className="outline"
                      onClick={() =>
                        save('/manage/' + id + '/meal', { ...m, available: !m.available })
                      }
                    >
                      {m.available ? 'Mark unavailable' : 'Make available'}
                    </button>
                  </div>
                ))}
              </section>
            ))}
        </>
      )}
    </>
  )
}
