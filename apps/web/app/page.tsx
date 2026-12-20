'use client'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import {
  Heart,
  MapPin,
  CheckCircle2,
  Search,
  CalendarDays,
  Info,
  Compass,
  X,
  LoaderCircle,
  Globe,
  UsersRound,
  Bookmark,
  Clock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Game, type GameState } from './game'
import { settings } from '../../../packages/tournament'
import { Home, Header } from './home'
import { call, local, signOut, photo, toggle, type Profile, type Result } from './client'
import {
  Back,
  Constraints,
  Summary,
  Dialog,
  MealCard,
  MealTypes,
  Feedback,
  Location,
  type Action,
  Chips,
} from './controls'
import { Account, BookingForm, BookingList, Preferences } from './account'
import { Study, Survey, tasks } from './research'
import { Group } from './group'
import { Manage } from './manage'
import { rank } from '../../../packages/engine'
import {
  places,
  labels,
  amd,
  type Catalog,
  type Context,
  type Match,
  type Meal,
  type Restaurant,
  type Booking,
} from '../../../packages/model'
import type { EventData } from '../../../packages/metrics'
type StudyState = { study: string; order: 'AB' | 'BA'; round: number; task: number }
function directions(r: Restaurant) {
  return (
    'https://www.google.com/maps/dir/?api=1&destination=' +
    r.coords.join(',') +
    '&travelmode=walking'
  )
}
function MapView({ r }: { r: Restaurant }) {
  const [lat, lng] = r.coords
  return (
    <>
      <iframe
        title={r.name + ' map'}
        loading="lazy"
        src={
          'https://www.openstreetmap.org/export/embed.html?bbox=' +
          [lng - 0.012, lat - 0.009, lng + 0.012, lat + 0.009].join(',') +
          '&layer=mapnik&marker=' +
          lat +
          ',' +
          lng
        }
      />
      <p>
        {r.address} · {lat.toFixed(4)}, {lng.toFixed(4)}
      </p>
      <a className="outline" href={directions(r)} target="_blank" rel="noreferrer">
        <MapPin />
        Get directions
      </a>
    </>
  )
}
export default function App() {
  const [game, setGame] = useState<GameState>({ settings: settings(), history: [] })
  const [loaded, setLoaded] = useState(false)
  const [comparison, comparisonSet] = useState<Match[]>([])
  const [screen, view] = useState('Home'),
    stack = useRef<string[]>([]),
    [message, tell] = useState(''),
    [error, fail] = useState(''),
    [busy, wait] = useState(''),
    [modal, popup] = useState(''),
    [lang, language] = useState<'en' | 'hy'>('en'),
    [profile, user] = useState<Profile>(),
    [catalog, data] = useState<Catalog>({ restaurants: [], meals: [] }),
    [place, locate] = useState('Yerevan'),
    [coords, position] = useState(places.Yerevan),
    [ctx, context] = useState<Context>({}),
    [step, stage] = useState(1),
    [result, results] = useState<Result>(),
    [checked, compare] = useState<string[]>([]),
    [m, meal] = useState<Match>(),
    [r, venue] = useState<Restaurant>(),
    [reason, why] = useState(''),
    [ingredient, avoid] = useState(''),
    [rated, sent] = useState(false),
    [bookings, list] = useState<Booking[]>([]),
    [party, guests] = useState(1),
    [code, room] = useState(''),
    [query, search] = useState(''),
    [sort, order] = useState('Relevance'),
    [page, number] = useState(0),
    [map, showMap] = useState(false),
    [filters, filter] = useState<Context>({}),
    [study, experiment] = useState<StudyState>(),
    [optin, consent] = useState(false),
    [previous, recent] = useState<Context>(),
    [recents, remember] = useState<string[]>([]),
    [previousScreen, afterLogin] = useState('Profile'),
    [sessionMatches, options] = useState<Match[]>([])
  const mode = useRef('guided'),
    decision = useRef(''),
    tracking = useRef<StudyState | undefined>(undefined),
    main = useRef<HTMLElement>(null),
    chain = useRef(Promise.resolve()),
    last = useRef(0),
    block = useRef(false)
  const defaults = profile?.personalize ? profile.preferences : {}
  function emit(kind: EventData['kind'], rating?: number[]) {
    const st = tracking.current
    if ((!st && !optin) || !decision.current) return
    const v = {
      session: decision.current,
      study: st?.study,
      mode: mode.current,
      condition: st ? st.order[st.round] : 'demo',
      task: st?.task,
      order: st?.order,
      kind,
      rating,
    }
    chain.current = chain.current
      .then(() => call('/analytics/events', v))
      .catch(() => {
        tell('One study event could not be saved.')
      })
  }
  function begin(value = 'guided') {
    mode.current = value
    decision.current = crypto.randomUUID()
    last.current = Date.now()
    emit('started')
    emit('mode')
  }
  function go(next: string, reset = false) {
    popup('')
    fail('')
    tell('')
    if (reset) stack.current = []
    else if (next !== screen) stack.current.push(screen)
    view(next)
    window.scrollTo(0, 0)
    setTimeout(() => main.current?.focus({ preventScroll: true }), 10)
  }
  function back() {
    const target = stack.current.pop() || 'Home',
      prior = stack.current.slice()
    go(target)
    stack.current = prior
  }
  const run: Action = async (fn, label = 'Loading…') => {
    if (block.current) return
    block.current = true
    wait(label)
    fail('')
    tell('')
    try {
      await fn()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Try again.'
      fail(msg)
      emit('error')
      if (/sign in again|expired.*sign/i.test(msg)) {
        sessionStorage.removeItem('signed')
        user(undefined)
      }
    } finally {
      wait('')
      block.current = false
    }
  }
  const sync = async () => {
    data(await call('/catalog'))
    setLoaded(true)
  }
  function setUser(p: Profile) {
    user(p)
    language(p.language === 'hy' ? 'hy' : 'en')
  }
  const myBookings = async () => list(await call('/me/reservations'))
  function join(id: string) {
    if (!/^[a-f0-9-]{36}$/i.test(id)) {
      fail('Invalid invitation. Check the link and try again.')
      return
    }
    run(async () => {
      await call('/groups/' + id + '/join', {})
      room(id)
      go('Group')
    })
  }
  useEffect(() => {
    let live = true
    const bootstrap = async () => {
      try {
        if (sessionStorage.signed) {
          const me = await call('/me')
          if (live) setUser(me)
        }
        if (live) await sync()
      } catch (e) {
        if (live) {
          sessionStorage.removeItem('signed')
          fail((e as Error).message)
        }
      }
    }
    bootstrap()
    if (location.hash.startsWith('#join/')) {
      join(location.hash.slice(6))
      history.replaceState(null, '', location.pathname)
    }
    const offline = () =>
      fail('You’re offline. Your current choices are still here. Reconnect and try again.')
    const online = () => {
      fail('')
      sync().catch(() => fail('Unable to load menus. Try again.'))
    }
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    return () => {
      live = false
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
    }
  }, [])
  useEffect(() => {
    if (screen === 'Reservations' && profile) run(myBookings)
  }, [screen, profile])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => tell(''), 4300)
    return () => clearTimeout(timer)
  }, [message])
  function nav(s: string) {
    if (s === 'Explore') {
      results(undefined)
      if (!study) begin('browse')
      filter(defaults)
      number(0)
      search('')
      order('Relevance')
      showMap(false)
      compare([])
    }
    go(s, true)
  }
  function openGroup() {
    if (!study) begin('group')
    room('')
    go('Group')
  }
  async function recommend(c: Context, quick = false) {
    emit('requested')
    recent(c)
    const res = await call<Result>('/recommendations', {
      context: { ...c, coords: c.coords || coords },
      quick,
    })
    results(res)
    options(res.matches)
    compare([])
    go('Results')
    emit('displayed')
  }
  function play(c?: Context) {
    run(async () => {
      let prefs = defaults
      if (!loaded) {
        if (sessionStorage.signed) {
          const me = await call<Profile>('/me')
          setUser(me)
          prefs = me.personalize ? me.preferences : {}
        }
        await sync()
      }
      if (!study) begin('game')
      setGame({ settings: settings(c ?? prefs), history: [] })
      go('Game')
    }, 'Loading meals…')
  }
  function start(kind: string, extra: Context = {}) {
    if (kind === 'game') return play()
    if (!study) begin(kind)
    const c = { ...defaults, ...extra }
    delete c.coords
    if (defaults.diet || extra.diet)
      c.diet = [...new Set([...(defaults.diet || []), ...(extra.diet || [])])]
    if (defaults.allergens || extra.allergens)
      c.allergens = [...new Set([...(defaults.allergens || []), ...(extra.allergens || [])])]
    if (defaults.avoid || extra.avoid)
      c.avoid = [...new Set([...(defaults.avoid || []), ...(extra.avoid || [])])]
    if (defaults.time && extra.time) c.time = Math.min(defaults.time, extra.time)
    if (defaults.budget && extra.budget) c.budget = Math.min(defaults.budget, extra.budget)
    if (defaults.distance && extra.distance)
      c.distance = Math.min(defaults.distance, extra.distance)
    context(c)
    stage(1)
    results(undefined)
    if (kind === 'guided') go('Guide')
    else run(() => recommend(c, kind === 'quick'), 'Finding a meal…')
  }
  function replace(item?: Match, reason = labels[6], ing?: string) {
    run(async () => {
      if (item) emit('rejected')
      const res = await call<Result>('/recommendations/' + result!.id + '/refine', {
        meal: item?.meal.id,
        reason,
        ingredient: ing,
        more: !item,
        coords,
      })
      results(res)
      context(res.context)
      options(item ? res.matches : [...sessionMatches, ...res.matches])
      compare([])
      popup('')
      emit('refined')
      emit('displayed')
    }, 'Updating choices…')
  }
  function auth(dest: string) {
    afterLogin(dest)
    go('Sign in')
  }
  function favorite(id: string) {
    if (!profile) return auth(screen)
    run(async () => {
      setUser(
        profile.favorites.includes(id)
          ? await call('/me/favorites/' + id, undefined, 'DELETE')
          : await call('/me/favorites', { id })
      )
      tell(profile.favorites.includes(id) ? 'Removed from favorites.' : 'Saved to favorites.')
    })
  }
  function select(item: Match) {
    run(async () => {
      if (result?.id && screen !== 'Game' && sessionMatches.some((v) => v.meal.id === item.meal.id))
        await call('/recommendations/' + result.id + '/select', { meal: item.meal.id })
      else if (profile) await call('/me/history', { meal: item.meal.id })
      if (profile) setUser(await call('/me'))
      emit('selected')
      emit('completed')
      remember([item.meal.id, ...recents.filter((x) => x !== item.meal.id)].slice(0, 3))
      sent(false)
      meal(item)
      venue(item.restaurant)
      guests(ctx.party || 1)
      popup('saved')
    }, 'Saving decision…')
  }
  function feedback(m: Match) {
    return !rated ? (
      <Feedback
        submit={(rating, reason) =>
          run(async () => {
            await call('/feedback', { meal: m.meal.id, rating, reason })
            emit('feedback')
            sent(true)
            tell('Thank you for your feedback.')
          })
        }
      />
    ) : (
      <p>Feedback saved.</p>
    )
  }
  function book(v: Restaurant) {
    venue(v)
    emit('bookingStarted')
    if (!profile) auth('Book')
    else go('Book')
  }
  function details(item: Match) {
    meal(item)
    venue(item.restaurant)
    emit('details')
    popup('meal')
  }
  function restaurant(v: Restaurant) {
    venue(v)
    go('Restaurant')
  }
  const matches = rank(catalog, { coords })
  function fromMeal(item: Meal) {
    return matches.find((a) => a.meal.id === item.id)
  }
  const bookable = (v: Restaurant) =>
    v.method !== 'Takeaway' && v.capacity > 0 && v.mode !== 'External'
  const reserve = (v: Restaurant) =>
    bookable(v) ? (
      <button className="primary" onClick={() => book(v)}>
        <CalendarDays />
        Reserve a table
      </button>
    ) : (
      <p>No in-app bookings. Demo contact · {v.contact}</p>
    )
  const narrow = ![
    'Home',
    'Results',
    'Explore',
    'Compare',
    'Manage',
    'Restaurant',
    'Chosen',
    'Game',
  ].includes(screen)
  const found =
    screen === 'Explore'
      ? rank(catalog, { ...filters, coords })
          .filter((v) =>
            [v.meal.name, v.restaurant.name, v.restaurant.cuisine]
              .join(' ')
              .toLowerCase()
              .includes(query.toLowerCase())
          )
          .sort((a, b) =>
            sort === 'Price' ? a.meal.price - b.meal.price : sort === 'Distance' ? a.km - b.km : 0
          )
      : []
  const compared = (screen === 'Explore' ? found : sessionMatches).filter((v) =>
    checked.includes(v.meal.id)
  )
  function route(item: Match) {
    return (
      <a
        className="primary route"
        href={directions(item.restaurant)}
        rel="noreferrer"
        target="_blank"
        onClick={() => emit('directions')}
      >
        {' '}
        <MapPin size={18} />
        Get directions
      </a>
    )
  }
  function booking(item: Match) {
    const count =
      (screen === 'Explore'
        ? filters.party
        : screen === 'Game'
          ? game.settings.context.party
          : ctx.party) || 1
    return bookable(item.restaurant) && item.restaurant.capacity >= count ? (
      <button
        className="outline"
        onClick={() => {
          meal(item)
          guests(count)
          book(item.restaurant)
        }}
      >
        <CalendarDays size={18} />
        Reserve a table
      </button>
    ) : null
  }
  function actions(item: Match, showDetails = true) {
    return (
      <div className="meal-actions">
        {route(item)}
        {booking(item)}
        <div className="row spread">
          {showDetails && (
            <button className="text" onClick={() => details(item)}>
              View details
            </button>
          )}
          <button className="text" onClick={() => select(item)}>
            Mark as chosen
          </button>
        </div>
      </div>
    )
  }
  function card(item: Match, explore = false, position?: number) {
    const id = item.meal.id
    return (
      <MealCard
        key={id}
        m={item}
        fav={!!profile?.favorites.includes(id)}
        save={() => favorite(id)}
        actions={actions(item)}
        badge={
          position && position <= 3
            ? position === 1
              ? '#1 · Best match'
              : '#' + position
            : undefined
        }
        restaurant={() => restaurant(item.restaurant)}
      >
        <div className="row spread tools">
          <label className="inline">
            <input
              type="checkbox"
              checked={checked.includes(id)}
              disabled={checked.length >= 3 && !checked.includes(id)}
              onChange={() => compare(toggle(checked, id))}
            />
            Compare
          </label>
          {!explore && (
            <button
              className="text"
              onClick={() => {
                meal(item)
                why('')
                avoid('')
                popup('reject')
              }}
            >
              Not for me
            </button>
          )}
        </div>
      </MealCard>
    )
  }
  function listMeals(ids: string[]) {
    return ids
      .map((id) => catalog.meals.find((v) => v.id === id))
      .filter((v): v is Meal => !!v)
      .map((item) => {
        const a = fromMeal(item)
        return (
          <div className="row item" key={item.id}>
            <img src={photo(item.photo)} alt="" />
            <div className="grow">
              <b>{item.name}</b>
              <p>
                {amd(item.price)} · {item.prep} min prep
              </p>
            </div>
            {a ? (
              <button className="text" onClick={() => details(a)}>
                View details
              </button>
            ) : (
              <small>Unavailable</small>
            )}
            {profile?.favorites.includes(item.id) && (
              <button className="text" onClick={() => favorite(item.id)}>
                Remove
              </button>
            )}
          </div>
        )
      })
  }
  function studyRound(st: StudyState) {
    tracking.current = st
    experiment(st)
    begin(st.order[st.round] === 'A' ? 'browse' : 'guided')
    if (st.order[st.round] === 'A') emit('displayed')
    context({})
    filter({})
    stage(1)
    results(undefined)
    compare([])
    search('')
    number(0)
    order('Relevance')
    go(st.order[st.round] === 'A' ? 'Explore' : 'Guide', true)
  }
  function finishStudy() {
    tracking.current = undefined
    experiment(undefined)
    decision.current = ''
    go('Home', true)
    tell('Study ended. Thank you for participating.')
  }
  function changeLanguage() {
    const next = lang === 'en' ? 'hy' : 'en'
    language(next)
    if (profile)
      run(async () =>
        setUser(
          await call(
            '/me/preferences',
            { preferences: profile.preferences, personalize: profile.personalize, language: next },
            'PUT'
          )
        )
      )
  }
  return (
    <div
      onClickCapture={() => {
        if (decision.current) {
          if (Date.now() - last.current > 900000 && !study) decision.current = ''
          else emit('interaction')
          last.current = Date.now()
        }
      }}
    >
      <a href="#main" className="skip">
        Skip to content
      </a>
      <Header screen={screen} place={place} locate={() => popup('location')} go={nav} lang={lang} />
      <main
        className={'wrap ' + (narrow ? 'narrow ' : '') + (screen === 'Home' ? '' : 'inner')}
        id="main"
        ref={main}
        tabIndex={-1}
        aria-busy={!!busy}
      >
        {study && (
          <div className="notice">
            <strong>Task {study.round + 1} of 2</strong> · {tasks[study.task - 1]}
            <div className="row">
              {!['Survey', 'SUS'].includes(screen) && (
                <button className="outline" onClick={() => go('Survey')}>
                  Finish task
                </button>
              )}
              <button className="text" onClick={finishStudy}>
                Leave study
              </button>
            </div>
          </div>
        )}
        {!['Home', 'Game', 'Guide', 'Explore', 'Reservations', 'Profile', 'SUS', 'Survey'].includes(
          screen
        ) && <Back onClick={back} />}
        {screen === 'Home' && (
          <>
            <Home lang={lang} start={start} group={openGroup} help={() => go('Help')} />
            {(previous || recents.length > 0) && (
              <section className="panel">
                <h2>Recently chosen</h2>
                {listMeals(recents)}
                {previous && (
                  <button className="outline" onClick={() => start('shortcut', previous)}>
                    Reuse last preferences
                  </button>
                )}
              </section>
            )}
          </>
        )}
        {screen === 'Game' && (
          <Game
            game={game}
            update={(next) => {
              setGame(next)
              if (next.history.length === 1 && next.history !== game.history) {
                guests(next.settings.context.party || 1)
              }
            }}
            catalog={catalog}
            coords={coords}
            place={place}
            cancel={back}
            choose={select}
            details={details}
            reserve={booking}
            directions={route}
            save={favorite}
            favorites={profile?.favorites ?? []}
          />
        )}
        {screen === 'Guide' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              emit('step')
              if (step < 3) {
                stage(step + 1)
                main.current?.focus()
                window.scrollTo(0, 0)
              } else run(() => recommend(ctx), 'Finding your matches…')
            }}
          >
            <div className="row spread">
              <Back onClick={() => (step > 1 ? stage(step - 1) : back())} />
              <b>Step {step} of 3</b>
            </div>
            <progress max={3} value={step} />
            <h1>
              {['What are you craving?', 'What works for you?', 'Any preferences?'][step - 1]}
            </h1>
            {step === 2 && !ctx.cravings?.length && !study && (
              <button type="button" className="outline" onClick={() => play(ctx)}>
                Play binary choice
              </button>
            )}
            <Summary c={ctx} />
            <div className="panel">
              <Constraints
                value={ctx}
                change={context}
                step={step}
                location={() => popup('location')}
                place={place}
              />
              <div className="row">
                <button className="primary">{step === 3 ? 'Find my meals' : 'Continue'}</button>
                {step !== 2 && (
                  <button
                    className="text"
                    type="button"
                    onClick={() => {
                      emit('skipped')
                      if (step === 1) {
                        context({ ...ctx, cravings: [] })
                        stage(2)
                      } else run(() => recommend(ctx))
                    }}
                  >
                    {step === 1 ? 'I don’t know' : 'Skip optional questions'}
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
        {screen === 'Results' && result && (
          <>
            <div className="row spread">
              <h1>
                {!sessionMatches.length
                  ? 'No matches this time'
                  : result.quick
                    ? 'Your quick pick'
                    : 'Your meal matches'}
              </h1>
              <button
                className="outline"
                onClick={() => {
                  stage(1)
                  go('Guide')
                }}
              >
                Adjust preferences
              </button>
            </div>
            {!study && (
              <button className="text" onClick={() => play(result.context)}>
                Play binary choice
              </button>
            )}
            <Summary c={result.context} />
            {!sessionMatches.length ? (
              <div className="panel">
                <p>
                  No open venue meets all of these requirements near {place}. Try a wider distance
                  or a larger budget, or check back during opening hours. Unknown allergen records
                  are excluded when you specify an allergy.
                </p>
                <button className="text" onClick={() => start('guided')}>
                  Start a new decision
                </button>
              </div>
            ) : (
              <>
                <p>
                  Demo menus · From {place} · Walking + prep estimates exclude eating and returning.{' '}
                  <button className="text" onClick={() => go('Help')}>
                    How we match
                  </button>
                </p>
                <div className={result.quick ? 'solo' : 'grid shortlist'}>
                  {sessionMatches.map((item, i) =>
                    card(item, false, result.quick ? undefined : i + 1)
                  )}
                </div>
                {result.more && (
                  <button
                    className="outline center"
                    onClick={() => (result.quick ? replace(sessionMatches[0]) : replace())}
                  >
                    {result.quick ? 'Show another' : 'Show more'}
                  </button>
                )}
              </>
            )}
          </>
        )}
        {screen === 'Explore' && (
          <>
            <h1>Explore meals</h1>
            <MealTypes
              value={filters}
              change={(v) => {
                filter(v)
                number(0)
                compare([])
              }}
            />
            <div className="row search">
              <label className="grow">
                Search
                <input
                  type="search"
                  placeholder="Meal, restaurant or cuisine"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value)
                    number(0)
                    compare([])
                  }}
                />
              </label>
              <label>
                Sort by
                <select
                  value={sort}
                  onChange={(e) => {
                    order(e.target.value)
                    number(0)
                  }}
                >
                  {['Relevance', 'Price', 'Distance'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <button className="outline" onClick={() => popup('filters')}>
                Filters
              </button>
              <button className="outline" onClick={() => showMap(!map)}>
                {map ? 'List view' : 'Map view'}
              </button>
            </div>
            <Summary c={filters} />
            <p>
              {found.length} demo meals · Straight-line distance from {place} · Estimates exclude
              eating and returning.
            </p>
            {map && found[page * 6] && <MapView r={found[page * 6].restaurant} />}
            <div className="grid">
              {found.slice(page * 6, page * 6 + 6).map((a) => card(a, true))}
            </div>
            {!found.length ? (
              <button
                className="outline"
                onClick={() => {
                  filter({})
                  search('')
                  number(0)
                }}
              >
                Clear search and filters
              </button>
            ) : (
              <div className="row center">
                <button
                  className="outline"
                  disabled={!page}
                  onClick={() => {
                    number(page - 1)
                    window.scrollTo(0, 0)
                  }}
                >
                  Previous
                </button>
                Page {page + 1} of {Math.ceil(found.length / 6)}
                <button
                  className="outline"
                  disabled={(page + 1) * 6 >= found.length}
                  onClick={() => {
                    number(page + 1)
                    window.scrollTo(0, 0)
                  }}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
        {['Explore', 'Results'].includes(screen) && compared.length > 0 && (
          <div className="compare">
            <button
              className="primary"
              disabled={compared.length < 2}
              onClick={() => {
                comparisonSet(compared)
                emit('compared')
                go('Compare')
              }}
            >
              Compare {compared.length} meals
            </button>
            <button className="text" onClick={() => compare([])}>
              Clear
            </button>
          </div>
        )}
        {screen === 'Compare' && (
          <>
            <h1>Compare meals</h1>
            <div className="grid">
              {comparison.map((a) => (
                <section key={a.meal.id} className="panel">
                  <h2>{a.meal.name}</h2>
                  {a.restaurant.name}
                  <b>
                    {amd(a.meal.price)}{' '}
                    {a.meal.price === Math.min(...comparison.map((x) => x.meal.price))
                      ? '· Lowest price'
                      : ''}
                  </b>
                  <p>
                    {a.km.toFixed(1)} km · ~{a.minutes} min{' '}
                    {a.minutes === Math.min(...comparison.map((x) => x.minutes)) ? '· Fastest' : ''}
                  </p>
                  <p>{a.meal.diet.join(', ') || 'No diet labels'}</p>
                  <p>{a.meal.ingredients.join(', ')}</p>
                  <p>{a.reason}</p>
                  {actions(a)}
                </section>
              ))}
            </div>
          </>
        )}
        {screen === 'Chosen' && m && (
          <>
            <h1>Meal chosen!</h1>
            <div className="detail">
              <img src={photo(m.meal.photo)} alt={m.meal.name} />
              <div className="panel">
                <h2>{m.meal.name}</h2>
                <button className="text start" onClick={() => restaurant(m.restaurant)}>
                  {m.restaurant.name} · Restaurant details
                </button>
                <b>
                  {amd(m.meal.price)} · {m.meal.prep} min prep
                </b>
                <p>{m.reason}</p>
                <div className="row">
                  {reserve(m.restaurant)}
                  <a
                    className="outline"
                    href={directions(m.restaurant)}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Get directions
                  </a>
                </div>
                <div className="row">
                  <button className="text" onClick={() => favorite(m.meal.id)}>
                    <Heart />
                    {profile?.favorites.includes(m.meal.id) ? 'Remove favorite' : 'Save meal'}
                  </button>
                  <button
                    className="text"
                    onClick={() =>
                      start('shortcut', {
                        ...ctx,
                        cravings: m.meal.tags,
                        exclude: [...(ctx.exclude || []), m.meal.id],
                      })
                    }
                  >
                    Find similar
                  </button>
                </div>
              </div>
            </div>
            {feedback(m)}
          </>
        )}
        {screen === 'Restaurant' && r && (
          <>
            <h1>{r.name}</h1>
            <div className="detail">
              <div>
                <MapView r={r} />
              </div>
              <section className="panel">
                <h2>{r.cuisine} · Demo restaurant</h2>
                <p>{r.description}</p>
                <p>
                  Daily {r.open}:00–{r.close}:00 ·{' '}
                  {r.method === 'Either' ? 'Dine in and takeaway' : r.method}
                </p>
                <p>
                  Menu range ·{' '}
                  {amd(
                    Math.min(...catalog.meals.filter((x) => x.rid === r.id).map((x) => x.price))
                  )}{' '}
                  –{' '}
                  {amd(
                    Math.max(...catalog.meals.filter((x) => x.rid === r.id).map((x) => x.price))
                  )}
                </p>
                <small>
                  {r.contact} · Updated {r.updated}
                </small>
                <div className="row">
                  {reserve(r)}
                  <button className="text" onClick={() => favorite(r.id)}>
                    <Heart />
                    {profile?.favorites.includes(r.id) ? 'Remove favorite' : 'Save restaurant'}
                  </button>
                </div>
              </section>
            </div>
            <h2>Menu</h2>
            {listMeals(catalog.meals.filter((x) => x.rid === r.id).map((x) => x.id))}
          </>
        )}
        {screen === 'Book' && profile && r && (
          <>
            <h1>Reserve a table</h1>
            <BookingForm
              r={r}
              initial={party}
              run={run}
              finish={(b) => {
                emit('submitted')
                if (b.status === 'Confirmed') emit('confirmed')
                list([b])
                go('Reservations', true)
                tell(
                  'Demo booking ' + b.status.toLowerCase() + ' · ' + b.id.slice(0, 10).toUpperCase()
                )
              }}
            />
          </>
        )}
        {screen === 'Reservations' && (
          <>
            <h1>Reservations</h1>
            <p>All bookings are demonstrations. No real tables are reserved.</p>
            {profile ? (
              <>
                <BookingList
                  data={bookings}
                  update={(b) =>
                    run(async () => {
                      await call('/reservations/' + b.id + '/cancel', {})
                      emit('cancelled')
                      await myBookings()
                      tell('Reservation cancelled.')
                    })
                  }
                />
                <button className="outline" onClick={() => nav('Explore')}>
                  Explore meals
                </button>
              </>
            ) : (
              <button className="primary" onClick={() => auth('Reservations')}>
                Sign in to manage bookings
              </button>
            )}
          </>
        )}
        {screen === 'Sign in' && (
          <>
            <h1>Access your account</h1>
            <p>
              Sign in to protect your reservations and saved choices. Finding a meal is open to
              everyone.
            </p>
            <Account
              run={run}
              done={async (p) => {
                setUser(p)
                await sync()
                go(previousScreen)
              }}
            />
          </>
        )}
        {screen === 'Profile' && (
          <>
            <h1>Profile</h1>
            {profile ? (
              <>
                <section className="panel">
                  <h2>{profile.email || profile.role + ' account'}</h2>
                  <div className="row">
                    {profile.role !== 'customer' && (
                      <button className="primary" onClick={() => go('Manage')}>
                        {profile.role === 'admin' ? 'Administration' : 'Restaurant manager'}
                      </button>
                    )}
                    <button className="outline" onClick={() => go('Preferences')}>
                      Edit preferences
                    </button>
                    <button
                      className="text"
                      onClick={() =>
                        run(async () => {
                          await signOut()
                          user(undefined)
                          context({})
                          results(undefined)
                          filter({})
                          recent(undefined)
                          remember([])
                          list([])
                          await sync()
                          go('Home', true)
                        })
                      }
                    >
                      Sign out
                    </button>
                  </div>
                </section>
                <section className="panel">
                  <h2>Favorites</h2>
                  {!profile.favorites.length && (
                    <p>Save meals or restaurants with the heart button.</p>
                  )}
                  {listMeals(profile.favorites)}
                  {catalog.restaurants
                    .filter((v) => profile.favorites.includes(v.id))
                    .map((v) => (
                      <button key={v.id} className="text" onClick={() => restaurant(v)}>
                        {v.name}
                      </button>
                    ))}
                  <h2>Recent choices</h2>
                  {!profile.history.length && <p>Your next signed-in choice will appear here.</p>}
                  {profile.history.map((v, i) => (
                    <details key={i}>
                      <summary>
                        {catalog.meals.find((x) => x.id === v.id)?.name} ·{' '}
                        {new Date(v.at).toLocaleDateString()}
                      </summary>
                      {listMeals([...new Set([v.id, ...v.shown])])}
                    </details>
                  ))}
                </section>
              </>
            ) : (
              <section className="panel">
                <h2>Your meals, in one place</h2>
                <p>Sign in for favorites, meal history, saved preferences and bookings.</p>
                <button className="primary" onClick={() => auth('Profile')}>
                  Sign in or register
                </button>
              </section>
            )}
            <section className="panel">
              <h2>Settings & privacy</h2>
              <button className="outline" onClick={changeLanguage}>
                <Globe />
                Home language · {lang === 'en' ? 'Հայերեն' : 'English'}
              </button>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={optin}
                  onChange={(e) => {
                    consent(e.target.checked)
                    decision.current = ''
                  }}
                />
                Share anonymous task events for this visit (optional)
              </label>
              <div className="row">
                <button className="text" onClick={() => go('Study')}>
                  Usability study
                </button>
                <button className="text" onClick={() => go('Help')}>
                  Help & privacy
                </button>
                <button className="text" onClick={openGroup}>
                  Group decisions
                </button>
              </div>
              {profile && (
                <button
                  className="danger"
                  onClick={() => {
                    if (
                      confirm(
                        'Permanently delete your account, favorites, preferences and booking history?'
                      )
                    )
                      run(async () => {
                        await call('/me', undefined, 'DELETE')
                        await signOut()
                        window.location.reload()
                      })
                  }}
                >
                  Delete account
                </button>
              )}
            </section>
          </>
        )}
        {screen === 'Preferences' && profile && (
          <>
            <h1>Preferences</h1>
            <Preferences
              profile={profile}
              save={(preferences, personalize) =>
                run(async () => {
                  setUser(
                    await call(
                      '/me/preferences',
                      { preferences, personalize, language: lang },
                      'PUT'
                    )
                  )
                  go('Profile')
                  tell('Preferences saved.')
                })
              }
            />
          </>
        )}
        {screen === 'Group' && (
          <>
            <h1>Group decision</h1>
            <Group
              code={code}
              run={run}
              join={(id) => {
                if (id)
                  call('/groups/' + id + '/join', {})
                    .then(() => room(id))
                    .catch((e) => {
                      room('')
                      fail(e.message)
                    })
              }}
              initial={{ ...defaults, coords }}
              place={place}
              reserve={(a, n) => {
                emit('selected')
                emit('completed')
                meal(a)
                venue(a.restaurant)
                guests(n)
                sent(false)
                go('Chosen')
              }}
            />
          </>
        )}
        {screen === 'Manage' && profile && profile.role !== 'customer' && (
          <Manage user={profile} data={catalog} reload={sync} run={run} />
        )}
        {screen === 'Study' && (
          <>
            <h1>Usability study</h1>
            <Study
              begin={(task) =>
                studyRound({
                  task,
                  study: crypto.randomUUID(),
                  round: 0,
                  order: crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? 'AB' : 'BA',
                })
              }
            />
          </>
        )}
        {screen === 'Survey' && study && (
          <Survey
            submit={(v) => {
              if (v) emit('ratings', v)
              go('SUS')
            }}
          />
        )}
        {screen === 'SUS' && study && (
          <Survey
            sus
            submit={(v) => {
              if (v) emit('sus', v)
              if (!study.round) studyRound({ ...study, round: 1 })
              else finishStudy()
            }}
          />
        )}
        {screen === 'Help' && (
          <>
            <h1>Help & privacy</h1>
            <section className="panel">
              <h2>How do the picks work?</h2>
              <p>
                We check open kitchens, menu availability and your limits first. We then weigh
                cravings, price, estimated time, distance and personal preferences, using only the
                information you give us. We vary the cuisines where possible.
              </p>
              <h2>Can I change my mind?</h2>
              <p>
                Choose “Not for me” to replace a suggestion. Refinements apply to this search only.
                Account preferences are saved separately.
              </p>
              <h2>What’s real?</h2>
              <p>
                This is a university demo. Venues, prices, ingredients, photos, opening hours and
                bookings are illustrative. Directions lead to a sample location. Verify allergens
                and actual routes independently.
              </p>
              <h2>What is saved?</h2>
              <p>
                Decisions and groups expire after a day. Account preferences and favorites stay
                until removed. We retain simulated booking records for 90 days after the visit.
                Optional research events use random IDs without your contact details, preferences or
                coordinates. Location is optional. Maps and routes use outside providers.
              </p>
              <p>
                For study help or a privacy request, contact your university study coordinator. You
                can delete your account from Profile.
              </p>
              <button className="outline" onClick={() => go('Study')}>
                Explore research mode
              </button>
            </section>
          </>
        )}
      </main>
      <footer className="wrap">
        <span>Crave · Less deciding. More enjoying.</span>
        <span>Demo restaurants, prices & bookings</span>
        <button className="text" onClick={() => go('Help')}>
          Help & privacy
        </button>
      </footer>
      {screen !== 'Home' && (
        <div className="demo">University demo · Fictional restaurants and bookings</div>
      )}
      {modal === 'saved' && m && (
        <Dialog title="Meal chosen!" close={() => popup('')}>
          <p>
            {m.meal.name} · {m.restaurant.name} · {amd(m.meal.price)}
          </p>
          <div className="row">
            {route(m)}
            {booking(m)}
          </div>
          {feedback(m)}
        </Dialog>
      )}
      {modal === 'meal' && m && (
        <Dialog title={m.meal.name} close={() => popup('')}>
          <button className="text" onClick={() => restaurant(m.restaurant)}>
            {m.restaurant.name} · Restaurant details
          </button>
          <p>{m.meal.description}</p>
          <p>Ingredients · {m.meal.ingredients.join(', ')}</p>
          <p>Diet · {m.meal.diet.join(', ') || 'No labels'}</p>
          <p>
            Allergens ·{' '}
            {m.meal.verified
              ? m.meal.allergens.join(', ') || 'None listed in the sample'
              : 'Unknown'}
            . Cross-contact is unverified.
          </p>
          <p>
            {amd(m.meal.price)} · {m.minutes - m.meal.prep} min walk + {m.meal.prep} min preparation
          </p>
          <small>Demo menu · Updated {m.meal.updated} · Portion unknown</small>
          {actions(m, false)}
          <button className="text" onClick={() => favorite(m.meal.id)}>
            {profile?.favorites.includes(m.meal.id) ? 'Remove favorite' : 'Save meal'}
          </button>
          <button
            className="text"
            onClick={() =>
              start('shortcut', {
                ...ctx,
                cravings: m.meal.tags,
                exclude: [...(ctx.exclude || []), m.meal.id],
              })
            }
          >
            Find similar
          </button>
        </Dialog>
      )}
      {modal === 'location' && (
        <Location
          place={place}
          close={() => popup('')}
          set={(name, c) => {
            locate(name)
            position(c)
            number(0)
            popup('')
            context({ ...ctx, coords: undefined })
            if (screen === 'Results') run(() => recommend({ ...ctx, coords: c }, !!result?.quick))
          }}
        />
      )}
      {modal === 'filters' && (
        <Dialog title="Filter meals" close={() => popup('')}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              number(0)
              compare([])
              popup('')
            }}
          >
            <Constraints
              value={filters}
              change={(v) => {
                filter(v)
                number(0)
              }}
              step={2}
            />
            <Chips
              title="Diet"
              value={filters.diet}
              items={['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free']}
              change={(diet) => filter({ ...filters, diet })}
            />
            <button className="primary">Apply filters</button>
          </form>
        </Dialog>
      )}
      {modal === 'reject' && m && (
        <Dialog title="What didn’t work?" close={() => popup('')}>
          <p>This only changes the current search.</p>
          <Chips
            title="Pick a reason"
            items={labels}
            value={[reason]}
            change={(a) => why(a[0])}
            single
          />
          {reason === labels[7] && (
            <Chips
              title="Ingredient"
              items={m.meal.ingredients}
              value={[ingredient]}
              change={(a) => avoid(a[0])}
              single
            />
          )}
          <button
            className="primary"
            disabled={!reason || (reason === labels[7] && !ingredient)}
            onClick={() => replace(m, reason, ingredient)}
          >
            Replace meal
          </button>
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
      <div role="status" aria-live="polite" className={busy || message ? 'toast' : 'sr'}>
        {busy && <LoaderCircle className="spin" />}
        {busy || message}
      </div>
      {error && !modal && (
        <div className="toast error" role="alert">
          {error}
          <button className="ghost" onClick={() => fail('')} aria-label="Dismiss error">
            <X />
          </button>
        </div>
      )}
    </div>
  )
}
