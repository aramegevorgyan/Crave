import type { Context, Match } from '../../../packages/model'
export type Profile = {
  role: string
  uid: string
  rid?: string
  email?: string
  preferences: Context
  personalize: boolean
  language: string
  favorites: string[]
  history: { id: string; at: number; shown: string[] }[]
}
export type Result = {
  id: string
  quick: boolean
  context: Context
  matches: Match[]
  more: boolean
}
export const local = process.env.NODE_ENV === 'development' && !process.env.NEXT_PUBLIC_API
const api = process.env.NEXT_PUBLIC_API || (local ? 'http://127.0.0.1:4000' : '')
const poolId = process.env.NEXT_PUBLIC_USER_POOL,
  clientId = process.env.NEXT_PUBLIC_CLIENT_ID
export async function pool() {
  if (!poolId || !clientId) throw Error('Account access is not configured.')
  const sdk = await import('amazon-cognito-identity-js')
  return new sdk.CognitoAuth({ userPoolId: poolId, clientId }, sdk.sessionStorageAdapter, false)
}
export async function signOut() {
  if (local) sessionStorage.removeItem('role')
  else await (await pool()).signOut()
  sessionStorage.removeItem('signed')
}
export async function call<T = any>(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET'
): Promise<T> {
  if (!api) throw Error('Service unavailable. Please contact the study coordinator.')
  if (!sessionStorage.guest) sessionStorage.guest = crypto.randomUUID()
  const headers: Record<string, string> = {
    'x-guest': sessionStorage.guest,
    'content-type': 'application/json',
  }
  if (local && sessionStorage.role) headers['x-demo'] = sessionStorage.role
  if (!local && sessionStorage.signed) {
    const token = (await (await pool()).fetchAuthSession()).tokens?.accessToken
    if (!token) throw Error('Please sign in again.')
    headers.authorization = 'Bearer ' + token.toString()
  }
  let res: Response
  try {
    res = await fetch(api + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(13000),
    })
  } catch {
    throw Error('Connection lost. Check your network and retry.')
  }
  const v = await res.json().catch(() => ({ error: 'Service temporarily unavailable. Try again.' }))
  if (!res.ok) throw Error(v.error || 'Please wait a moment and try again.')
  return v
}
export const photo = (id: number) => '/images/' + id + '.webp'
export const toggle = (list: string[] = [], val: string) =>
  list.includes(val) ? list.filter((s) => s !== val) : [...list, val]
export const clean = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
export const copy = {
  en: {
    nav: ['Home', 'Explore', 'Reservations', 'Profile'],
    title: ['Hungry but', 'undecided?'],
    intro: "Find something you'll actually enjoy, without wasting time deciding.",
    cta: ['Help me decide', 'Choose for me'],
    quick: 'Quick picks',
    group: 'Deciding together?',
    start: 'Start a group',
  },
  hy: {
    nav: ['Գլխավոր', 'Ուսումնասիրել', 'Ամրագրումներ', 'Հաշիվ'],
    title: ['Քաղցա՞ծ ես,', 'ի՞նչ ուտել։'],
    intro: 'Ընտրիր այն, ինչ իսկապես կհավանես՝ առանց ժամանակ կորցնելու։',
    cta: ['Օգնիր ընտրել', 'Ընտրիր իմ փոխարեն'],
    quick: 'Արագ ընտրություն',
    group: 'Միասի՞ն եք ընտրում։',
    start: 'Ստեղծել խումբ',
  },
}
