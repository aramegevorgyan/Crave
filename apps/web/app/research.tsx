import { useState, useEffect } from 'react'
import { call } from './client'
import { susItems, ydate } from '../../../packages/model'
import type { EventData } from '../../../packages/metrics'
import type { Action } from './controls'
export const tasks = [
  'Find lunch within 30 minutes and 3,000 AMD.',
  'Choose a meal without a specific craving.',
  'Find a vegetarian meal.',
  'Reject one option and choose another.',
  'Reserve a table for three.',
  'Cancel a demo reservation.',
  'Decide without an account.',
  'Reach a group dining decision.',
]
export function Study({ begin }: { begin: (task: number) => void }) {
  const [task, set] = useState(1)
  return (
    <section className="panel">
      <h2>Compare two ways to choose</h2>
      <p>
        Try the same task with browsing and guided choices, in random order. You can stop at any
        time. Participation is optional.
      </p>
      <p>
        We collect task events, timing, random session IDs and optional ratings for 90 days. Your
        location, account and food preferences aren’t included. All restaurants and bookings are
        simulated.
      </p>
      <label>
        Task
        <select value={task} onChange={(e) => set(+e.target.value)}>
          {tasks.map((t, i) => (
            <option key={t} value={i + 1}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <button className="primary" onClick={() => begin(task)}>
        I agree · Start study
      </button>
    </section>
  )
}
export function Survey({
  submit,
  sus = false,
}: {
  submit: (ratings?: number[]) => void
  sus?: boolean
}) {
  const questions = sus
    ? susItems
    : ['Ease of use', 'Mental effort', 'Decision confidence', 'Satisfaction']
  const [scores, set] = useState<number[]>([])
  return (
    <section className="panel">
      <h2>{sus ? 'System Usability Scale' : 'How did this task feel?'}</h2>
      <p>{sus ? '1 = Strongly disagree · 5 = Strongly agree' : '1 = Very low · 5 = Very high'}</p>
      {questions.map((q, i) => (
        <fieldset key={i}>
          <legend>{q}</legend>
          <div className="row">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                className="chip"
                key={n}
                aria-pressed={scores[i] === n}
                onClick={() => {
                  const a = [...scores]
                  a[i] = n
                  set(a)
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="row">
        <button
          className="primary"
          disabled={!questions.every((_, i) => scores[i])}
          onClick={() => submit(scores)}
        >
          Submit ratings
        </button>
        <button className="text" onClick={() => submit()}>
          Skip questionnaire
        </button>
      </div>
    </section>
  )
}
export function Analytics({ run }: { run: Action }) {
  const [condition, change] = useState('demo'),
    [from, set] = useState(ydate(Date.now() - 30 * 86400000)),
    [to, end] = useState(ydate()),
    [data, show] = useState<{ metrics: Record<string, number | null>; events: EventData[] }>()
  const refresh = () =>
    run(async () => {
      show(await call('/admin/analytics?' + new URLSearchParams({ condition, from, to })))
    })
  useEffect(() => {
    refresh()
  }, [])
  function exportData() {
    const csv = [
      'session,study,condition,order,task,mode,event,utc,ratings',
      ...data!.events.map((e) =>
        [
          e.session,
          e.study,
          e.condition,
          e.order,
          e.task,
          e.mode,
          e.kind,
          new Date(e.time).toISOString(),
          e.rating?.join(' '),
        ].join(',')
      ),
    ].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = 'crave-events.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <section className="panel">
      <h2>Usability analytics</h2>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          refresh()
        }}
      >
        <label>
          Dataset
          <select
            value={condition}
            onChange={(e) => {
              change(e.target.value)
              show(undefined)
            }}
          >
            <option value="demo">Demo · opt-in</option>
            <option value="A">Study A · Browse</option>
            <option value="B">Study B · Guided</option>
          </select>
        </label>
        <label>
          From
          <input
            type="date"
            required
            max={to}
            value={from}
            onChange={(e) => {
              set(e.target.value)
              show(undefined)
            }}
          />
        </label>
        <label>
          To
          <input
            type="date"
            min={from}
            required
            value={to}
            onChange={(e) => {
              end(e.target.value)
              show(undefined)
            }}
          />
        </label>
        <button className="outline">Apply filters</button>
      </form>
      {data && (
        <>
          <p>{data.events.length} events · Yerevan dates · A dash means insufficient data.</p>
          <div className="metrics">
            {Object.entries(data.metrics).map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <b>{v ?? '—'}</b>
              </div>
            ))}
          </div>
          <h3>Decision funnel</h3>
          {['Sessions', 'Reached results', 'Selected a meal', 'Completed'].map((k) => (
            <label key={k}>
              {k} ({data.metrics[k]})
              <progress value={data.metrics[k] || 0} max={data.metrics.Sessions || 1} />
            </label>
          ))}
          <button className="outline" onClick={exportData}>
            Export CSV
          </button>
        </>
      )}
    </section>
  )
}
