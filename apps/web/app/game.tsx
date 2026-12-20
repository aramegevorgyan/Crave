import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Check,
  Clock,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Undo2,
  X,
} from 'lucide-react'
import { amd, input, type Catalog, type Match } from '../../../packages/model'
import {
  bracket,
  decide,
  dishes,
  categories,
  type Settings,
  type Round,
  type Dish,
} from '../../../packages/tournament'
import { Chips, Constraints, Summary, MealTypes } from './controls'
import { photo } from './client'
import './game.css'

export type GameState = { settings: Settings; history: Round[]; vendor?: string }
type Props = {
  game: GameState
  update: (next: GameState) => void
  catalog: Catalog
  coords: [number, number]
  place: string
  cancel: () => void
  choose: (item: Match) => void
  details: (item: Match) => void
  reserve: (item: Match) => ReactNode
  directions: (item: Match) => ReactNode
  save: (id: string) => void
  favorites: string[]
}
const modes = [
  [4, 'Quick'],
  [8, 'Standard'],
  [16, 'Full discovery'],
] as const

function Option({ dish, choose, solo }: { dish: Dish; choose: () => void; solo: boolean }) {
  const { meal: m, restaurant: r } = dish.offers[0]
  return (
    <button className="duel-card" onClick={choose}>
      <img alt="" src={photo(m.photo)} />
      <span className="duel-info">
        <span className="duel-kind">
          {dish.category} ·{' '}
          {m.diet.includes('Vegan')
            ? 'Vegan'
            : m.diet.includes('Vegetarian')
              ? 'Vegetarian'
              : r.cuisine}
        </span>
        <strong>{dish.name}</strong>
        <span>{r.name}</span>
        <b>{amd(m.price)}</b>
        <span>
          <Clock size={16} /> {m.prep} min prep
        </span>
        <small>
          {m.verified
            ? m.allergens.length
              ? 'Contains ' + m.allergens.join(', ')
              : 'No listed allergens'
            : 'Allergens unknown'}
        </small>
      </span>
      <span className="primary">{solo ? 'Accept this meal' : 'Choose this'}</span>
    </button>
  )
}
export function Game({
  game,
  update,
  catalog,
  coords,
  place,
  cancel,
  choose,
  details,
  reserve,
  directions,
  save,
  favorites,
}: Props) {
  const { settings, history, vendor } = game
  const [draft, edit] = useState<Settings>()
  const [notice, say] = useState('')
  const [warning, warn] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const pool = dishes(catalog, settings, coords)
  const current = history.at(-1)
  const remaining = current ? [...current.pairs, ...current.next] : []
  const invalid = (current?.winner ? [current.winner] : remaining).some((key) => !pool.has(key))
  const winner = current?.winner && pool.get(current.winner)
  const count = Math.min(settings.size, pool.size)
  const choice = history.length
  const total = choice + remaining.length - 2
  const pair = current?.pairs.slice(0, 2) ?? []
  const upcoming = current?.pairs.slice(2, 4) ?? []
  const solo = pair.length === 1
  const title = draft
    ? 'Adjust preferences'
    : invalid
      ? 'The menu has changed'
      : winner
        ? 'You found your craving!'
        : !current
          ? 'Binary choice game'
          : solo
            ? 'One meal left'
            : pair.length
              ? 'What sounds better right now?'
              : 'No dishes left'
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [title, choice])
  function start() {
    say('')
    update({ settings, history: [bracket(pool, settings.size)] })
  }
  function pick(key: string | null) {
    if (!current) return
    const next = decide(current, key)
    say(
      key === null ? 'Both dishes removed.' : next.winner ? '' : pool.get(key)!.name + ' advances.'
    )
    update({ settings, history: [...history, next] })
  }
  function undo() {
    say('Last choice undone.')
    update({ settings, history: history.slice(0, -1) })
  }
  const adjust = (
    <button
      className="outline"
      onClick={() => {
        warn('')
        edit(settings)
      }}
    >
      <SlidersHorizontal />
      Adjust preferences
    </button>
  )
  const controls = (
    <div className="row duel-actions">
      {current && !invalid && (
        <button className="outline" onClick={undo} disabled={choice < 2}>
          <Undo2 />
          Undo last choice
        </button>
      )}
      {current && !invalid && pair.length === 2 && (
        <button className="outline" onClick={() => pick(null)}>
          Neither appeals to me
        </button>
      )}
      {adjust}
      <button className="text" onClick={cancel}>
        <X />
        Cancel
      </button>
    </div>
  )
  return (
    <section className={'duel' + (!current || draft || invalid ? ' duel-setup' : '')}>
      <div className="duel-kind">
        {!current && !draft ? 'Crave' : 'Binary choice'} · {place}
      </div>
      <div className="row spread">
        <h1 tabIndex={-1} ref={heading}>
          {title}
        </h1>
        {current && !invalid && !draft && pair.length === 2 && (
          <strong className="duel-stage">
            {current.stage} · Choice {choice} of {total}
          </strong>
        )}
      </div>
      {draft ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!input.safeParse(draft.context).success) {
              warn('Check your entries. Use up to 25 ingredients, each at most 60 characters.')
              return
            }
            update({ settings: draft, history: [] })
            edit(undefined)
            say('Preferences updated.')
          }}
        >
          {current && (
            <p>Applying changes starts a new game. Your other preferences stay the same.</p>
          )}
          <Chips
            title="Only show these categories (optional)"
            items={categories}
            value={draft.include}
            change={(include) =>
              edit({
                ...draft,
                include,
                exclude: draft.exclude.filter((x) => !include.includes(x)),
              })
            }
          />
          <Chips
            title="Exclude these categories"
            items={categories}
            value={draft.exclude}
            change={(exclude) =>
              edit({
                ...draft,
                exclude,
                include: draft.include.filter((x) => !exclude.includes(x)),
              })
            }
          />
          <label className="inline">
            <input
              type="checkbox"
              checked={draft.bookable}
              onChange={(e) => edit({ ...draft, bookable: e.target.checked })}
            />
            Only restaurants with table reservations
          </label>
          <Constraints
            step={0}
            value={draft.context}
            change={(context) => edit({ ...draft, context })}
          />
          {warning && <p role="alert">{warning}</p>}
          <div className="row">
            <button className="primary">Apply preferences</button>
            <button type="button" className="text" onClick={() => edit(undefined)}>
              Cancel changes
            </button>
          </div>
        </form>
      ) : !current ? (
        <>
          <p>Pick your favorite of two dishes. Each winner moves on until one meal remains.</p>
          <MealTypes
            value={settings.context}
            change={(context) => update({ settings: { ...settings, context }, history: [] })}
          />
          <div className="duel-banner">
            <div>
              <strong>How many dishes?</strong>
              <span>We’ll use fewer if your filters or opening hours limit the menu.</span>
            </div>
            <div className="duel-pics" aria-hidden="true">
              {[5, 1].map((id) => (
                <img key={id} alt="" src={photo(id)} />
              ))}
            </div>
          </div>
          <div className="duel-modes" role="group" aria-label="Game length">
            {modes.map(([size, name]) => (
              <button
                key={size}
                aria-pressed={settings.size === size}
                onClick={() => update({ settings: { ...settings, size }, history: [] })}
              >
                <b>{name}</b>
                <span>{size} dishes</span>
                <small>{size - 1} choices</small>
                {settings.size === size && <Check />}
              </button>
            ))}
          </div>
          <Summary c={settings.context} />
          {(settings.include.length > 0 || settings.exclude.length > 0 || settings.bookable) && (
            <p>
              {[
                ...settings.include,
                ...settings.exclude.map((k) => 'No ' + k),
                settings.bookable && 'Table reservations',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          <p role="status">
            {count > 1
              ? count +
                ' dishes available for this game · ' +
                (count - 1) +
                (count === 2 ? ' choice' : ' choices')
              : count
                ? 'Only one dish fits. You can review it before deciding.'
                : 'No dishes match at open restaurants. Try changing a category, budget or distance, or check back later.'}
          </p>
          <div className="row duel-actions">
            {count > 0 && (
              <button className="primary" onClick={start}>
                {count === 1 ? 'Review meal' : 'Start game'}
                <ArrowRight />
              </button>
            )}
            {adjust}
            <button className="text" onClick={cancel}>
              Cancel
            </button>
          </div>
        </>
      ) : invalid ? (
        <>
          <p>
            A dish is no longer available for this location or time. Restart to refresh the options.
          </p>
          <button className="primary" onClick={() => update({ settings, history: [] })}>
            Refresh game
          </button>
          {controls}
        </>
      ) : winner ? (
        <>
          <div className="duel-result">
            <img src={photo(winner.offers[0].meal.photo)} alt="" />
            <div>
              <span className="duel-kind">
                <Trophy /> Your pick
              </span>
              <h2>{winner.name}</h2>
              <p>
                {choice > 2
                  ? 'Your choices brought this dish to the top.'
                  : 'You picked this dish.'}
              </p>
              {winner.offers.length > 1 && (
                <label>
                  Choose a restaurant
                  <select
                    value={vendor ?? ''}
                    onChange={(e) => update({ ...game, vendor: e.target.value })}
                  >
                    <option value="">Compare {winner.offers.length} offers</option>
                    {winner.offers.map(({ meal, restaurant, km }) => (
                      <option key={meal.id} value={meal.id}>
                        {restaurant.name} · {amd(meal.price)} · {meal.prep} min prep ·{' '}
                        {km.toFixed(1)} km
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {winner.offers
                .filter((m) => winner.offers.length === 1 || m.meal.id === vendor)
                .map((item) => {
                  const { meal, restaurant: r, km, minutes } = item
                  return (
                    <div key={meal.id} className="duel-offer">
                      <h3>
                        {r.name} · {amd(meal.price)}
                      </h3>
                      <p>
                        {meal.name} · {meal.prep} min prep · ~{minutes} min with walk
                      </p>
                      <p>
                        {r.address} · {km.toFixed(1)} km · Open ·{' '}
                        {r.method === 'Either' ? 'Dine in or takeaway' : r.method}
                      </p>
                      <p>
                        {meal.diet.join(' · ')} · Allergens:{' '}
                        {meal.verified ? meal.allergens.join(', ') || 'None listed' : 'Unknown'}
                      </p>
                      <div className="row">
                        {directions(item)}
                        {reserve(item)}
                      </div>
                      <div className="row">
                        <button className="text" onClick={() => choose(item)}>
                          Mark as chosen
                        </button>
                      </div>
                      <div className="row">
                        <button className="text" onClick={() => details(item)}>
                          View meal details
                        </button>
                        <button className="text" onClick={() => save(meal.id)}>
                          {favorites.includes(meal.id)
                            ? 'Remove from favorites'
                            : 'Add to favorites'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              <button className="outline" onClick={start}>
                <RotateCcw />
                Play again
              </button>
            </div>
          </div>
          {controls}
        </>
      ) : (
        <>
          <div className="sr" role="status">
            {notice}{' '}
            {pair.length === 2 &&
              current.stage +
                ' · Choice ' +
                choice +
                ' of ' +
                total +
                '. ' +
                pair.map((k) => pool.get(k)!.name).join(' or ')}
          </div>
          {pair.length === 2 && <progress aria-label="Game progress" value={choice} max={total} />}
          {solo && (
            <p>There’s only one eligible dish left. Accept it or change your preferences.</p>
          )}
          {!pair.length && (
            <>
              <p>Both dishes were removed. Undo your last choice or try another game.</p>
              <button className="primary" onClick={start}>
                Play again
              </button>
            </>
          )}
          {pair.length > 0 && (
            <div className={'duel-pair' + (solo ? ' duel-solo' : '')}>
              {pair.map((key) => (
                <Option key={key} dish={pool.get(key)!} choose={() => pick(key)} solo={solo} />
              ))}
              {!solo && (
                <span aria-hidden="true" className="duel-or">
                  or
                </span>
              )}
            </div>
          )}
          {controls}
          <p className="duel-note">
            {notice}{' '}
            {pair.length > 0 &&
              'Each card shows one eligible offer. Compare restaurants after your final pick.'}
          </p>
          {upcoming.map((key) => (
            <img hidden key={key} src={photo(pool.get(key)!.offers[0].meal.photo)} alt="" />
          ))}
        </>
      )}
    </section>
  )
}
