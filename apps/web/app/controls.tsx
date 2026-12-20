import { useEffect, useState, useRef, type ReactNode } from 'react'
import {
  Check,
  ChevronLeft,
  X,
  MapPin,
  LocateFixed,
  Clock,
  Heart,
  UsersRound,
  Store,
  CheckCircle2,
} from 'lucide-react'
import {
  mealTypes,
  cravings,
  diets,
  cuisines,
  allergens,
  places,
  amd,
  type Context,
  type Match,
} from '../../../packages/model'
import { toggle, clean, photo } from './client'
export type Action = (task: () => Promise<void>, label?: string) => Promise<void>
export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="dialog-title">
      <div className="row spread">
        <h2 id="dialog-title">{title}</h2>
        <button className="ghost" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Back({ onClick }: { onClick: () => void }) {
  return (
    <button className="ghost back" onClick={onClick}>
      <ChevronLeft size={18} />
      Back
    </button>
  )
}
export function Chips({
  title,
  items,
  value = [],
  change,
  single = false,
}: {
  title: string
  items: string[]
  value?: string[]
  change: (v: string[]) => void
  single?: boolean
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="row">
        {items.map((x) => (
          <button
            key={x}
            type="button"
            className="chip"
            aria-pressed={value.includes(x)}
            onClick={() => change(single ? [x] : toggle(value, x))}
          >
            {value.includes(x) && <Check size={16} />}
            {x}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
export function Location({
  place,
  set,
  close,
}: {
  place: string
  set: (v: string, c: [number, number]) => void
  close: () => void
}) {
  const [text, write] = useState(''),
    [error, fail] = useState('')
  return (
    <Dialog title="Where are you eating?" close={close}>
      <p>Pick an area to estimate distance. Yerevan uses Republic Square as the starting point.</p>
      <label>
        Neighborhood or landmark
        <input placeholder="Search Yerevan" value={text} onChange={(e) => write(e.target.value)} />
      </label>
      <div className="row">
        {Object.keys(places)
          .filter((x) => x.toLowerCase().includes(text.toLowerCase()))
          .map((x) => (
            <button
              className="chip"
              aria-pressed={place === x}
              key={x}
              onClick={() => set(x, places[x])}
            >
              {x}
            </button>
          ))}
      </div>
      <p className="muted">
        Use this device once for nearby options. We round the coordinates and don’t save a location
        history. You can also select an area above.
      </p>
      <button
        className="outline"
        onClick={() => {
          if (!navigator.geolocation) return fail('Location unavailable. Choose an area above.')
          fail('Looking up your location…')
          navigator.geolocation.getCurrentPosition(
            (p) =>
              set('Current location', [
                +p.coords.latitude.toFixed(3),
                +p.coords.longitude.toFixed(3),
              ]),
            () => fail('Location unavailable. Choose an area above.'),
            { timeout: 7500 }
          )
        }}
      >
        <LocateFixed />
        Use current location
      </button>
      <p role="status">{error}</p>
    </Dialog>
  )
}
export function Summary({ c }: { c: Context }) {
  const values = [
    ...(c.mealTypes || []),
    ...(c.cravings || []),
    c.time && c.time + ' min',
    c.budget && amd(c.budget),
    c.distance && c.distance + ' km',
    c.method !== 'Either' && c.method,
    ...(c.diet || []),
    ...(c.cuisines || []),
    ...(c.allergens || []).map((x) => 'No ' + x),
    ...(c.avoid || []).map((x) => 'No ' + x),
    c.party && c.party + ' guests',
  ].filter(Boolean)
  return values.length ? <p className="summary">{values.join(' · ')}</p> : null
}
export function MealTypes({ value, change }: { value: Context; change: (next: Context) => void }) {
  const active = value.mealTypes ?? []
  return (
    <fieldset className="occasions">
      <legend>What are you looking for?</legend>
      <div className="row">
        {mealTypes.map((t, i) => (
          <button
            key={t}
            type="button"
            className="chip"
            aria-pressed={active.includes(t)}
            onClick={() =>
              change({
                ...value,
                mealTypes: active.includes(t) ? active.filter((v) => v !== t) : [...active, t],
              })
            }
          >
            <img alt="" width="29" height="29" src={photo([15, 1, 4, 7, 14][i])} />
            {t}
            {active.includes(t) && <Check size={16} />}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          aria-pressed={!active.length}
          onClick={() => change({ ...value, mealTypes: [] })}
        >
          Anything
        </button>
      </div>
    </fieldset>
  )
}
export function Constraints({
  value: c,
  change,
  step,
  location,
  place,
}: {
  value: Context
  change: (c: Context) => void
  step: number
  location?: () => void
  place?: string
}) {
  const [custom, show] = useState(!!c.budget && ![2000, 3500, 5000, 10000].includes(c.budget))
  const set = (v: Context) => change({ ...c, ...v })
  return (
    <>
      {(!step || step === 1) && <MealTypes value={c} change={change} />}
      {(!step || step === 1) && (
        <Chips
          title="Cravings · pick any that appeal"
          items={cravings}
          value={c.cravings}
          change={(cravings) => set({ cravings })}
        />
      )}
      {(!step || step === 2) && (
        <>
          {location && (
            <button type="button" className="outline" onClick={location}>
              <MapPin />
              {place} · Change location
            </button>
          )}
          <Chips
            title="How much time do you have?"
            items={['15 min', '30 min', '45 min', '60 min', 'No limit']}
            value={[c.time ? c.time + ' min' : 'No limit']}
            single
            change={(a) => set({ time: parseInt(a[0]) || undefined })}
          />
          <Chips
            title="Maximum budget per person (AMD)"
            items={['2,000', '3,500', '5,000', '10,000', 'Flexible', 'Custom']}
            value={[custom ? 'Custom' : c.budget ? c.budget.toLocaleString('en-US') : 'Flexible']}
            single
            change={(a) => {
              show(a[0] === 'Custom')
              set({ budget: a[0] === 'Custom' ? 0 : Number(a[0].replace(',', '')) || undefined })
            }}
          />
          {custom && (
            <label>
              Custom amount in AMD
              <input
                required
                type="number"
                min="1"
                max="1000000"
                value={c.budget || ''}
                onChange={(e) => set({ budget: Number(e.target.value) })}
              />
            </label>
          )}
          <Chips
            title="Maximum distance"
            items={['0.5 km', '1 km', '2 km', '5 km', 'Anywhere']}
            value={[c.distance ? c.distance + ' km' : 'Anywhere']}
            single
            change={(a) => set({ distance: parseFloat(a[0]) || undefined })}
          />
          <Chips
            title="How will you eat?"
            items={['Dine in', 'Takeaway', 'Either']}
            value={[c.method || 'Either']}
            single
            change={(a) => set({ method: a[0] as Context['method'] })}
          />
          <small>
            Time estimates include prep and walking at 4 km/h in a straight line. Allow extra time
            for the route and eating.
          </small>
        </>
      )}
      {(!step || step === 3) && (
        <>
          <Chips
            title="Required diet"
            items={diets}
            value={c.diet}
            change={(diet) => set({ diet })}
          />
          <Chips
            title="Allergens to exclude"
            items={allergens}
            value={c.allergens}
            change={(allergens) => set({ allergens })}
          />
          <small>
            We exclude unknown allergen records when you declare an allergy. These menus are
            simulated. Always check ingredients and cross-contact with a restaurant.
          </small>
          <label>
            Ingredients to avoid (comma separated)
            <input
              placeholder="Onion, garlic"
              defaultValue={c.avoid?.join(', ')}
              onChange={(e) => set({ avoid: clean(e.target.value) })}
            />
          </label>
          <Chips
            title="Favorite cuisines"
            items={cuisines}
            value={c.cuisines}
            change={(cuisines) => set({ cuisines })}
          />
          <label>
            People dining
            <input
              type="number"
              min={1}
              max={12}
              value={c.party ?? ''}
              placeholder="1"
              onChange={(e) => set({ party: Number(e.target.value) || undefined })}
            />
          </label>
        </>
      )}
    </>
  )
}
export function MealCard({
  m,
  actions,
  restaurant,
  fav,
  save,
  children,
  badge,
}: {
  m: Match
  actions: ReactNode
  restaurant: () => void
  fav: boolean
  save: () => void
  children?: ReactNode
  badge?: string
}) {
  return (
    <article className={badge ? 'meal ranked' : 'meal'}>
      <div className="photo">
        <img src={photo(m.meal.photo)} alt={m.meal.name} width="304" height="304" />
        <button className="heart" aria-label="Favorite meal" aria-pressed={fav} onClick={save}>
          <Heart fill={fav ? 'currentColor' : 'none'} />
        </button>
        {badge && <span className="badge">{badge}</span>}
      </div>
      <div className="content">
        <h2>{m.meal.name}</h2>
        <button className="text start" onClick={restaurant}>
          <Store size={17} />
          {m.restaurant.name}
        </button>
        <b>{amd(m.meal.price)}</b>
        <div className="row small">
          <MapPin />
          {m.km.toFixed(1)} km <Clock />~{m.minutes} min · {m.minutes - m.meal.prep} walk +{' '}
          {m.meal.prep} prep
        </div>
        <div className="row">
          {m.meal.diet.map((t) => (
            <span className="tag" key={t}>
              {t}
            </span>
          ))}
        </div>
        <p>{m.reason}</p>
        <div className="grow" />
        {actions}
        {children}
      </div>
    </article>
  )
}
export function Feedback({ submit }: { submit: (rating: number, reason: string) => void }) {
  const [rating, set] = useState(0),
    [reason, why] = useState('')
  const names = [
    'Not a good match',
    'Okay — not quite what I wanted',
    'Good — I would choose it again',
    'Great — exactly what I wanted',
  ]
  return (
    <section className="panel">
      <h2>How was your choice?</h2>
      <Chips
        title="Optional feedback"
        items={names.slice().reverse()}
        value={rating ? [names[rating - 1]] : []}
        change={(v) => set(names.indexOf(v[0]) + 1)}
        single
      />
      {!!rating && (
        <>
          <Chips
            title="Why? (optional)"
            items={[
              'Taste',
              'Price',
              'Distance',
              'Waiting time',
              'Portion size',
              'Dietary mismatch',
              'Other',
            ]}
            value={[reason]}
            change={(v) => why(v.at(-1) || '')}
          />
          <button className="primary" onClick={() => submit(rating, reason)}>
            Send feedback
          </button>
        </>
      )}
    </section>
  )
}
