import { useState, useEffect } from 'react'
import { call, photo } from './client'
import { type Context, type Match, amd } from '../../../packages/model'
import { type Action, Constraints } from './controls'
type Room = {
  id: string
  owner: boolean
  ready: number
  count: number
  expires: number
  submitted: boolean
  ownVote?: string
  options: (Match & { votes: number })[]
  final?: string
}
export function Group({
  code,
  run,
  join,
  reserve,
  initial,
  place,
}: {
  code: string
  run: Action
  join: (code: string) => void
  reserve: (m: Match, n: number) => void
  initial: Context
  place: string
}) {
  const [room, set] = useState<Room>(),
    [prefs, update] = useState(initial),
    [edit, change] = useState(false),
    [copied, copy] = useState(false),
    [link, type] = useState('')
  const load = () => call<Room>('/groups/' + code).then(set)
  useEffect(() => {
    if (code) run(load)
  }, [code])
  function send(action: string, body: unknown) {
    run(async () => {
      set(await call('/groups/' + code + '/' + action, body))
      change(false)
    })
  }
  if (!code)
    return (
      <section className="panel">
        <h2>Choose together</h2>
        <p>
          Invite up to 11 friends. Share the link only with your group. Your individual constraints
          stay private and the invitation expires after 24 hours.
        </p>
        <button
          className="primary"
          onClick={() => run(async () => join((await call('/groups', {})).id))}
        >
          Create group
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            join(link.split('/').pop()!)
          }}
        >
          <label>
            Invite link or code
            <input required value={link} onChange={(e) => type(e.target.value)} />
          </label>
          <button className="outline">Join group</button>
        </form>
      </section>
    )
  if (!room) return <p>Opening invitation…</p>
  const href = window.location.origin + '/#join/' + code,
    choice = room.options.find((m) => m.meal.id === room.final)
  return (
    <section className="panel">
      {!choice && (
        <>
          <label>
            Private invitation
            <input readOnly value={href} onFocus={(e) => e.target.select()} />
          </label>
          <div className="row">
            <button
              className="outline"
              onClick={() =>
                run(async () => {
                  await navigator.clipboard.writeText(href)
                  copy(true)
                })
              }
            >
              {copied ? 'Link copied' : 'Copy invite'}
            </button>
            <button className="text" onClick={() => run(load)}>
              Refresh group
            </button>
          </div>
          <p>
            {room.ready} of {room.count} ready · Expires{' '}
            {new Date(room.expires * 1000).toLocaleString()}
          </p>
        </>
      )}
      {choice ? (
        <>
          <h2>Group choice</h2>
          <h3>
            {choice.meal.name} · {choice.restaurant.name}
          </h3>
          <p>{amd(choice.meal.price)} per person</p>
          <button className="primary" onClick={() => reserve(choice, room.count)}>
            View group choice
          </button>
        </>
      ) : !room.submitted || edit ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send('preferences', prefs)
          }}
        >
          <h2>Your private preferences</h2>
          <p>
            Starting from {place}. A rounded location is kept privately for this group for up to 24
            hours. Each person can set their own limits. Changing them resets the votes.
          </p>
          <Constraints step={0} value={prefs} change={update} />
          <button className="primary">Submit preferences</button>
        </form>
      ) : (
        <>
          <button className="text" onClick={() => change(true)}>
            Adjust my preferences
          </button>
          {room.ready !== room.count ? (
            <p>Waiting for the rest of the group. Refresh to see updates.</p>
          ) : !room.options.length ? (
            <p>
              No available meal meets everyone’s limits. Check budgets, time and distance together.
              Keep essential restrictions.
            </p>
          ) : (
            <>
              <h2>Vote for a meal</h2>
              {room.options.map((m) => (
                <div className="item" key={m.meal.id}>
                  <div className="row">
                    <img src={photo(m.meal.photo)} alt="" />
                    <div>
                      <b>{m.meal.name}</b>
                      <p>
                        {m.restaurant.name} · {amd(m.meal.price)} · {m.votes} votes
                      </p>
                    </div>
                  </div>
                  <div className="row">
                    <button
                      className="chip"
                      aria-pressed={room.ownVote === m.meal.id}
                      onClick={() => send('vote', { meal: m.meal.id })}
                    >
                      Vote
                    </button>
                    {room.owner && (
                      <button
                        className="outline"
                        onClick={() => {
                          if (confirm('Finalize this choice for everyone?'))
                            send('finalize', { meal: m.meal.id })
                        }}
                      >
                        Finalize choice
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </section>
  )
}
