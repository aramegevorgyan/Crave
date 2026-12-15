import { useState } from 'react'
import { call, local, pool, type Profile } from './client'
import { type Action, Constraints } from './controls'
import type { Booking, Context, Restaurant } from '../../../packages/model'
import { ydate, stamp } from '../../../packages/model'
import { useEffect } from 'react'
export function Account({ run, done }: { run: Action; done: (v: Profile) => Promise<void> }) {
  const [mode, set] = useState('Sign in'),
    [email, e] = useState(''),
    [password, p] = useState(''),
    [code, c] = useState(''),
    [msg, hint] = useState('')
  const finish = async () => {
    sessionStorage.signed = '1'
    await done(await call('/me'))
  }
  async function submit() {
    const auth = await pool(),
      action = mode,
      username = email,
      confirmationCode = code
    if (action === 'Create account')
      await auth.signUp({ username, password, options: { userAttributes: { email } } })
    else if (action === 'Verify email') await auth.confirmSignUp({ username, confirmationCode })
    else if (action === 'Forgot password') await auth.resetPassword({ username })
    else if (action === 'Reset password')
      await auth.confirmResetPassword({ username, confirmationCode, newPassword: password })
    else {
      const login = await auth.signIn({ username, password })
      if (!login.isSignedIn) {
        if (login.nextStep.signInStep === 'CONFIRM_SIGN_UP') {
          await auth.resendSignUpCode({ username })
          set('Verify email')
          hint('Check your inbox for the verification code.')
          return
        }
        throw Error('Please reset your password or contact the coordinator.')
      }
    }
    if (action === 'Sign in') return finish()
    const next =
      action === 'Create account'
        ? 'Verify email'
        : action === 'Forgot password'
          ? 'Reset password'
          : 'Sign in'
    set(next)
    hint(next === 'Sign in' ? 'All set. Please sign in.' : 'Check your inbox for the code.')
    p('')
  }
  if (local)
    return (
      <section className="panel">
        <h2>Local demonstration accounts</h2>
        <p>Sign in with a test identity. Only available on this computer in development.</p>
        <div className="row">
          {['customer', 'second', 'manager', 'admin'].map((x, i) => (
            <button
              className="outline"
              key={x}
              onClick={() =>
                run(async () => {
                  sessionStorage.role = x
                  await finish()
                })
              }
            >
              {['Customer', 'Second customer', 'Restaurant manager', 'Administrator'][i]}
            </button>
          ))}
        </div>
      </section>
    )
  return (
    <form
      className="panel"
      onSubmit={(a) => {
        a.preventDefault()
        run(submit)
      }}
    >
      <h2>{mode}</h2>
      <p role="status">{msg}</p>
      <label>
        Email
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(a) => e(a.target.value.trim())}
        />
      </label>
      {['Verify email', 'Reset password'].includes(mode) && (
        <label>
          Email code
          <input
            required
            autoComplete="one-time-code"
            value={code}
            onChange={(a) => c(a.target.value)}
          />
        </label>
      )}
      {!['Verify email', 'Forgot password'].includes(mode) && (
        <>
          <label>
            Password
            <input
              required
              minLength={10}
              type="password"
              autoComplete={mode === 'Sign in' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(a) => p(a.target.value)}
            />
          </label>
          <small>At least 10 characters, including uppercase, lowercase and a number.</small>
        </>
      )}
      <button className="primary">{mode}</button>
      <div className="row">
        {['Sign in', 'Create account', 'Verify email', 'Forgot password']
          .filter((x) => mode !== x)
          .map((x) => (
            <button
              key={x}
              type="button"
              className="text"
              onClick={() => {
                set(x)
                hint('')
              }}
            >
              {x}
            </button>
          ))}
      </div>
    </form>
  )
}
export function Preferences({
  profile,
  save,
}: {
  profile: Profile
  save: (v: Context, enabled: boolean) => void
}) {
  const [c, set] = useState(profile.preferences),
    [enabled, toggle] = useState(profile.personalize)
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        save(c, enabled)
      }}
    >
      <h2>Saved preferences</h2>
      <label className="inline">
        <input type="checkbox" checked={enabled} onChange={(e) => toggle(e.target.checked)} />
        Use these settings, favorites and feedback for future suggestions
      </label>
      <Constraints value={c} change={set} step={0} />
      <div className="row">
        <button className="primary">Save preferences</button>
        <button
          type="button"
          className="outline"
          onClick={() => {
            if (confirm('Clear saved preferences and disable personalization?')) save({}, false)
          }}
        >
          Reset preferences
        </button>
      </div>
    </form>
  )
}
type Slot = { time: string; left: number; capacity: number }
export function BookingForm({
  r,
  initial,
  run,
  finish,
}: {
  r: Restaurant
  initial: number
  run: Action
  finish: (b: Booking) => void
}) {
  const [date, d] = useState(ydate(Date.now() + 86400000)),
    [time, t] = useState(''),
    [guests, g] = useState(initial),
    [contact, c] = useState(''),
    [slots, set] = useState<Slot[]>(),
    [review, show] = useState(false),
    [key] = useState(() => crypto.randomUUID()),
    [error, fail] = useState('')
  useEffect(() => {
    let live = true
    set(undefined)
    t('')
    fail('')
    if (date)
      call('/restaurants/' + r.id + '/availability?date=' + date)
        .then((data) => {
          if (live) set(data)
        })
        .catch((e) => {
          if (live) fail(e.message)
        })
    return () => {
      live = false
    }
  }, [date, r.id])
  return (
    <section className="panel">
      <h2>{r.name}</h2>
      <p className="notice">
        Demonstration only. No real table will be booked. Use a fictional contact such as
        demo@example.org.
      </p>
      {review ? (
        <>
          <h3>Review your reservation</h3>
          <p>
            {date} · {time} Yerevan time · {guests} guests
          </p>
          <p>{contact}</p>
          <div className="row">
            <button className="outline" onClick={() => show(false)}>
              Edit
            </button>
            <button
              className="primary"
              onClick={() =>
                run(async () => {
                  try {
                    finish(
                      await call('/reservations', { rid: r.id, date, time, guests, contact, key })
                    )
                  } catch (e) {
                    show(false)
                    throw e
                  }
                }, 'Checking seats…')
              }
            >
              Confirm demo booking
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            show(true)
          }}
        >
          <div className="row">
            <label>
              Date
              <input
                type="date"
                required
                value={date}
                min={ydate()}
                max={ydate(Date.now() + 30 * 86400000)}
                onChange={(e) => d(e.target.value)}
              />
            </label>
            <label>
              Guests
              <input
                type="number"
                required
                min={1}
                max={12}
                value={guests || ''}
                onChange={(e) => {
                  g(+e.target.value)
                  t('')
                }}
              />
            </label>
          </div>
          <fieldset>
            <legend>Available times · Yerevan</legend>
            <div className="row slots">
              {error ||
                (!slots
                  ? 'Checking availability…'
                  : slots.some((s) => s.left >= guests)
                    ? slots
                        .filter((s) => s.left >= guests)
                        .map((s) => (
                          <button
                            className="chip"
                            type="button"
                            key={s.time}
                            aria-pressed={time === s.time}
                            onClick={() => t(s.time)}
                          >
                            {s.time}
                          </button>
                        ))
                    : 'No seats for this group. Try another date.')}
            </div>
          </fieldset>
          <label>
            Contact email
            <input
              required
              type="email"
              placeholder="demo@example.org"
              maxLength={100}
              value={contact}
              onChange={(e) => c(e.target.value)}
            />
          </label>
          <button className="primary" disabled={!time}>
            Review reservation
          </button>
        </form>
      )}
    </section>
  )
}
export function BookingList({
  data,
  update,
  manage = false,
}: {
  data: Booking[]
  update: (b: Booking, state: string) => void
  manage?: boolean
}) {
  const [past, toggle] = useState(false)
  const list = data
    .filter((b) => past !== ['Pending', 'Confirmed'].includes(b.status))
    .sort((a, b) => (past ? -1 : 1) * (stamp(a.date, a.time) - stamp(b.date, b.time)))
  return (
    <>
      <div className="row">
        <button className="chip" aria-pressed={!past} onClick={() => toggle(false)}>
          Upcoming
        </button>
        <button className="chip" aria-pressed={past} onClick={() => toggle(true)}>
          History
        </button>
      </div>
      {!list.length && <p>No {past ? 'past' : 'upcoming'} reservations here.</p>}
      {list.map((b) => (
        <article className="panel" key={b.id}>
          <div className="row spread">
            <h3>{b.name}</h3>
            <strong className="tag">{b.status}</strong>
          </div>
          <p>
            {b.date} · {b.time} Yerevan · {b.guests} guests
          </p>
          <small>
            Demo booking · Ref {b.id.slice(0, 10).toUpperCase()}
            {manage && b.contact ? ' · ' + b.contact : ''}
          </small>
          <div className="row">
            {!past &&
              [
                ...(manage && b.status === 'Pending' ? ['Confirmed', 'Declined'] : []),
                'Cancelled',
              ].map((s) => (
                <button
                  key={s}
                  className="text"
                  onClick={() => {
                    if (confirm('Change this demo booking to ' + s.toLowerCase() + '?'))
                      update(b, s)
                  }}
                >
                  {s === 'Cancelled'
                    ? 'Cancel reservation'
                    : s === 'Confirmed'
                      ? 'Accept'
                      : 'Decline'}
                </button>
              ))}
          </div>
        </article>
      ))}
    </>
  )
}
