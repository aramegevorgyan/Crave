import { useState } from 'react'
import { MealTypes } from './controls'
import {
  Sparkles,
  ArrowRight,
  Dices,
  UsersRound,
  ChevronDown,
  MapPin,
  House,
  Compass,
  CalendarDays,
  CircleUserRound,
  Heart,
  Clock3,
  ShieldCheck,
  Utensils,
  Check,
  SlidersHorizontal,
  MessageCircleHeart,
} from 'lucide-react'
import { copy } from './client'
import type { Context } from '../../../packages/model'
type Lang = keyof typeof copy
export function Header({
  lang,
  place,
  screen,
  go,
  locate,
}: {
  lang: Lang
  place: string
  screen: string
  go: (s: string) => void
  locate: () => void
}) {
  const tabs = ['Home', 'Explore', 'Reservations', 'Profile']
  return (
    <header>
      <div className="wrap bar">
        <button className="brand" aria-label="Crave home" onClick={() => go('Home')}>
          <svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="currentColor"
              d="M2 21Q1 40 19 42h10Q46 39 46 21ZM24 18Q24 2 43 3Q41 19 24 18ZM20 18Q5 19 5 7Q20 6 20 18"
            />
            <path
              d="M12 27q2 6 8 7"
              stroke="white"
              fill="none"
              strokeLinecap="round"
              strokeWidth="3"
            />
          </svg>
          crave
        </button>
        <nav aria-label="Main">
          {[House, Compass, CalendarDays, CircleUserRound].map((I, i) => (
            <button
              key={i}
              aria-current={screen === tabs[i] ? 'page' : undefined}
              onClick={() => go(tabs[i])}
            >
              <I />
              {copy[lang].nav[i]}
            </button>
          ))}
        </nav>
        <button className="location" onClick={locate}>
          <MapPin size={19} />
          <span>{place}</span>
          <ChevronDown size={16} />
        </button>
      </div>
    </header>
  )
}
function Drawing({ i }: { i: number }) {
  const art = [
    <g key="clock" fill="#f7ad50" stroke="#654327">
      <circle cx="26" cy="28" r="18" />
      <circle fill="#fff9ec" cx="26" cy="28" r="14" />
      <path fill="none" d="M26 19v10l7 3M26 9V5m-4 0h8m10 6 3 3m-1-1-3 3M5 17h6m-9 6h5M3 31h4" />
    </g>,
    <g key="cash" stroke="#385c3f" fill="#8ac399">
      <rect x="4" y="15" width="38" height="25" rx="5" transform="rotate(-12 23 27)" />
      <rect x="6" y="19" width="39" height="24" rx="5" />
      <path d="M10 25h7m-7 4h4" fill="none" />
      <rect x="30" y="26" width="17" height="11" rx="4" fill="#e6f1cf" />
      <circle cx="36" cy="31.5" r="1" />
      <circle cx="29" cy="12" r="8" stroke="#875322" fill="#f2bb52" />
      <path stroke="#875322" d="M29 8v8m3-7h-4a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3h-4" />
    </g>,
    <g key="salad" stroke="#355839">
      <path fill="#91be61" d="M8 30C-3 14 7 16 12 16Q12 5 22 13Q28 2 34 12Q47 7 42 26Z" />
      <path d="M13 16l10 12m9-17-6 16" fill="none" />
      <path fill="#b8d877" d="M17 25Q12 15 21 17Q26 7 30 20Q37 10 43 19L41 28Z" />
      <circle cx="34" cy="24" r="7" fill="#ef865c" stroke="#874536" />
      <path fill="#f8e7be" d="M4 25H46Q44 43 24 44Q7 43 4 25Z" />
      <path fill="none" d="M6 30h37M17 44h15" />
    </g>,
    <g key="soup" stroke="#78432c">
      <path fill="none" d="M17 15c-6-7 6-7 1-12m8 11C21 9 30 8 26 4m7 12c-4-5 5-7 2-10" />
      <path d="M34 25 46 9q5-1 2 4L38 26" fill="#d6ba92" />
      <ellipse fill="#ffcb58" cx="24" cy="25" rx="21" ry="6" />
      <path fill="#ef9068" d="M3 25q21 10 42 0-1 14-16 18H18Q5 39 3 25Z" />
      <path fill="none" d="M15 44h18M11 24h4m4 2h7m1-3h2" />
      <path stroke="white" d="M10 32l4 4" />
    </g>,
    <g key="pin" stroke="#325d4b" fill="#a8ceb4">
      <path fill="#f9e9b6" d="m7 26 12-4 13 5 10-4 5 17-13 4-14-4-17 4Z" />
      <path fill="none" d="M19 25v14m13-9 2 14" />
      <path fill="#79b79a" d="M39 17q0 9-14 19Q11 26 11 17a14 14 0 1 1 28 0Z" />
      <circle cx="25" cy="17" r="5" fill="#fff" />
    </g>,
  ]
  return (
    <svg
      width="46"
      height="46"
      viewBox="0 0 52 52"
      aria-hidden="true"
      strokeWidth="2.1"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {art[i]}
    </svg>
  )
}
const picks: [string, Context][] = [
  ['Quick lunch', { time: 30 }],
  ['On a budget', { budget: 2000 }],
  ['Healthy options', { cravings: ['Healthy'] }],
  ['Comfort food', { cravings: ['Comfort food'] }],
  ['Nearby', { distance: 1 }],
]
export function Home({
  lang,
  start,
  group,
  help,
}: {
  lang: Lang
  start: (kind: string, c?: Context) => void
  group: () => void
  help: () => void
}) {
  const t = copy[lang]
  const [quick, setQuick] = useState<Context>({})
  return (
    <>
      <section className="hero" lang={lang}>
        <div className="dish" aria-hidden="true">
          <svg className="blob" viewBox="0 0 640 510" preserveAspectRatio="none">
            <path
              fill="#dfebda"
              d="M282-15C271 61 198 59 118 118C11 195 91 285 53 368C28 422 57 510 161 535H695V-15Z"
            />
            <g fill="none" stroke="#b2ceae" strokeWidth="2.5" strokeLinecap="round">
              <path d="M526 44q108 17 84 165M598 100q-10-58 43-77-6 59-43 77ZM605 124q17-46 67-33-12 44-67 33ZM581 72q-36 2-62-38 44-12 62 38Zm21 94q35-42 74-15-32 36-74 15ZM214 450Q115 460 87 523M111 491q-70-7-57-80 55 25 57 80ZM152 469q-55-24-31-79 44 33 31 79ZM135 482q59-28 82 29-52 18-82-29Z" />
            </g>
          </svg>
          <img src="/images/bowl.webp" width="960" height="960" alt="" fetchPriority="high" />
          <svg
            className="rays"
            viewBox="0 0 70 75"
            fill="none"
            stroke="#db9544"
            strokeWidth="6"
            strokeLinecap="round"
          >
            <path d="M43 13l8 22M10 33l22 15M5 64l21-1" />
          </svg>
          <svg
            className="heartArt"
            viewBox="0 0 132 100"
            fill="none"
            stroke="#316c50"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 92q47 9 61-31" strokeDasharray="7 10" />
            <path d="M74 48C27 2 80-4 84 26 108-13 135 30 74 48Z" />
          </svg>
        </div>
        <div className="heroCopy">
          <h1>
            {t.title[0]}
            <br />
            <span>
              {t.title[1]}
              <svg aria-hidden="true" viewBox="0 0 370 19" preserveAspectRatio="none">
                <path fill="#edb464" d="M2 13Q132-8 333 5q43 4 30 8Q178 6 8 18Z" />
              </svg>
            </span>
          </h1>
          <p>{t.intro}</p>
          <div className="paths">
            {[
              {
                id: 'guided',
                title: t.cta[0],
                desc:
                  lang === 'hy'
                    ? 'Ստացեք մինչև երեք առաջարկ'
                    : 'Answer a few questions for up to three matches.',
                icon: Sparkles,
              },
              {
                id: 'quick',
                title: t.cta[1],
                desc:
                  lang === 'hy' ? 'Մեկ առաջարկ՝ անմիջապես' : 'Get one suitable meal right away.',
                icon: Dices,
              },
              {
                id: 'game',
                title: lang === 'hy' ? 'Խաղալ ընտրության խաղը' : 'Play binary choice',
                desc:
                  lang === 'hy'
                    ? 'Ընտրեք երկու ուտեստներից մեկը'
                    : 'Pick between two dishes until one wins.',
                icon: Utensils,
              },
            ].map(({ id, title, desc, icon: Icon }) => (
              <button
                key={id}
                className={'path ' + id}
                aria-label={title}
                onClick={() => start(id, id === 'quick' ? quick : undefined)}
              >
                <Icon />
                <span>
                  <strong>{title}</strong>
                  <small>{desc}</small>
                </span>
                <ArrowRight />
              </button>
            ))}
          </div>
          <details className="quick-filter">
            <summary>
              {lang === 'hy' ? 'Ընտրել սննդի տեսակը' : 'Choose for me · optional meal type'}
              {quick.mealTypes?.length ? ' · ' + quick.mealTypes.join(', ') : ''}
            </summary>
            <MealTypes value={quick} change={setQuick} />
          </details>
        </div>
      </section>
      <section className="picks">
        <h2>{t.quick}</h2>
        <div>
          {picks.map(([label, c], i) => (
            <button key={label} onClick={() => start('shortcut', c)}>
              <Drawing i={i} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="together">
        <div className="round">
          <UsersRound />
        </div>
        <div>
          <h2>{t.group}</h2>
          <p>Find a meal that works for everyone, then vote together.</p>
        </div>
        <button className="outline" onClick={group}>
          {t.start}
        </button>
      </section>
      <section className="how">
        <div className="row spread">
          <h2>How it works</h2>
          <button className="text" onClick={help}>
            Help & privacy
          </button>
        </div>
        <div className="grid">
          {[SlidersHorizontal, Utensils, Check].map((I, i) => (
            <div key={i}>
              <I />
              <h3>
                {
                  [
                    'Tell us how you feel',
                    'Get a few suitable recommendations',
                    'Decide and enjoy',
                  ][i]
                }
              </h3>
              <p>
                {
                  [
                    'Share a craving, a budget or a time limit. Skip anything optional.',
                    'See up to three meals and why they fit. No account needed.',
                    'Save a choice, get directions or try a demo reservation.',
                  ][i]
                }
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
