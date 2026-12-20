export const events = [
  'started',
  'mode',
  'step',
  'skipped',
  'requested',
  'displayed',
  'rejected',
  'refined',
  'directions',
  'details',
  'compared',
  'selected',
  'completed',
  'bookingStarted',
  'submitted',
  'confirmed',
  'cancelled',
  'feedback',
  'error',
  'ratings',
  'sus',
  'interaction',
] as const
export type EventData = {
  session: string
  kind: (typeof events)[number]
  time: number
  condition: 'A' | 'B' | 'demo'
  rating?: number[]
  order?: string
  task?: number
  study?: string
  mode?: string
}
export const sus = (ratings: number[]) => {
  if (ratings.length !== 10 || ratings.some((n) => !Number.isInteger(n) || n < 1 || n > 5))
    throw Error('Ten answers are required')
  return 2.5 * ratings.reduce((sum, n, i) => sum + (i % 2 ? 5 - n : n - 1), 0)
}
export function metrics(all: EventData[], now = Date.now()) {
  const groups = new Map<string, EventData[]>()
  for (const e of all.slice().sort((a, b) => a.time - b.time)) {
    if (!groups.has(e.session)) groups.set(e.session, [])
    groups.get(e.session)!.push(e)
  }
  const sessions = [...groups.values()].filter((a) => a.some((e) => e.kind === 'started'))
  const first = (a: EventData[], k: string) => a.find((e) => e.kind === k)?.time
  const elapsed = (a: EventData[], start: string, end: string) => {
    const s = first(a, start),
      t = first(a, end)
    if (s === undefined || t === undefined || t < s) return []
    const seq = a.filter((e) => e.time >= s && e.time <= t)
    if (seq.some((e, i) => i && e.time - seq[i - 1].time > 900000)) return []
    return [(t - s) / 1000]
  }
  const seconds = sessions.flatMap((a) => elapsed(a, 'started', 'completed')).sort((a, b) => a - b),
    n = seconds.length
  const abandoned = sessions.filter(
    (a) =>
      !elapsed(a, 'started', 'completed').length &&
      (now - a.at(-1)!.time >= 900000 || a.some((e, i) => i && e.time - a[i - 1].time > 900000))
  ).length
  const mean = (v: number[]) =>
    v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null
  const count = (k: string) => all.filter((e) => e.kind === k).length
  const ratio = (a: number, b: number) => (b ? +((100 * a) / b).toFixed(1) : null)
  const ratings = all.filter((e) => e.kind === 'ratings' && e.rating?.length === 4)
  const duration = [...groups.values()].flatMap((a) => elapsed(a, 'bookingStarted', 'submitted'))
  const closed = n + abandoned
  return {
    Sessions: sessions.length,
    Completed: n,
    Active: sessions.length - closed,
    Abandoned: abandoned,
    'Median seconds': n
      ? (seconds[Math.floor(n / 2)] + seconds[Math.floor((n - 1) / 2)]) / 2
      : null,
    'Mean seconds': mean(seconds),
    'Completion %': ratio(n, closed),
    'Abandonment %': ratio(abandoned, closed),
    'Mean interactions': mean(
      sessions
        .filter((a) => elapsed(a, 'started', 'completed').length)
        .map(
          (a) =>
            a.filter((e) => e.kind === 'interaction' && e.time <= first(a, 'completed')!).length
        )
    ),
    'Rejection rate %': ratio(
      sessions.filter(
        (a) => a.some((e) => e.kind === 'rejected') && a.some((e) => e.kind === 'displayed')
      ).length,
      sessions.filter((a) => a.some((e) => e.kind === 'displayed')).length
    ),
    'Refinements per session': sessions.length
      ? +(count('refined') / sessions.length).toFixed(2)
      : null,
    Ratings: ratings.length,
    Ease: mean(ratings.map((e) => e.rating![0])),
    Effort: mean(ratings.map((e) => e.rating![1])),
    Confidence: mean(ratings.map((e) => e.rating![2])),
    Satisfaction: mean(ratings.map((e) => e.rating![3])),
    'Bookings started': count('bookingStarted'),
    'Booking completion %': ratio(duration.length, count('bookingStarted')),
    'Booking seconds': mean(duration),
    Errors: count('error'),
    'SUS responses': count('sus'),
    'SUS score': mean(all.filter((e) => e.kind === 'sus').map((e) => sus(e.rating!))),
    'Reached results': sessions.filter((a) => first(a, 'displayed') !== undefined).length,
    'Selected a meal': sessions.filter((a) => first(a, 'selected') !== undefined).length,
  }
}
