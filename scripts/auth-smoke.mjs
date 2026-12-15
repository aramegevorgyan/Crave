import {
  CognitoIdentityProviderClient,
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminSetUserPasswordCommand,
} from '@aws-sdk/client-cognito-identity-provider'
import { randomUUID } from 'node:crypto'
import { CognitoAuth, inMemoryStorageAdapter } from 'amazon-cognito-identity-js'
import { readFileSync } from 'node:fs'
const cfg = Object.fromEntries(
  readFileSync('apps/web/.env.production.local', 'utf8')
    .trim()
    .split('\n')
    .map((l) => l.split('='))
)
const userPoolId = cfg.NEXT_PUBLIC_USER_POOL,
  clientId = cfg.NEXT_PUBLIC_CLIENT_ID,
  UserPoolId = userPoolId,
  Username = 'qa-' + randomUUID() + '@example.org',
  password = randomUUID() + 'A1z'
const provider = new CognitoIdentityProviderClient({ region: userPoolId.split('_')[0] })
const sdk = new CognitoAuth({ userPoolId, clientId }, inMemoryStorageAdapter, false)
let created = false,
  removed = false
try {
  await provider.send(
    new AdminCreateUserCommand({
      Username,
      UserPoolId,
      MessageAction: 'SUPPRESS',
      UserAttributes: [{ Name: 'email', Value: Username }],
    })
  )
  created = true
  await provider.send(
    new AdminSetUserPasswordCommand({ Username, UserPoolId, Password: password, Permanent: true })
  )
  const login = await sdk.signIn({ username: Username, password })
  if (!login.isSignedIn) throw Error('Sign-in failed')
  const token = (await sdk.fetchAuthSession()).tokens.accessToken.toString()
  const call = async (path, body, method = body ? 'POST' : 'GET') => {
    const r = await fetch(cfg.NEXT_PUBLIC_API + path, {
      method,
      body: body ? JSON.stringify(body) : undefined,
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    })
    console.log(method, path.replace(/\/[0-9a-f]{24}/, '/ref'), r.status)
    if (!r.ok) throw Error((await r.json()).error)
    return r.json()
  }
  if ((await call('/me')).role !== 'customer') throw Error('Unexpected role')
  const date = new Date(Date.now() + 86400000 + 14400000).toISOString().slice(0, 10)
  const request = {
    date,
    time: '16:30',
    guests: 2,
    key: randomUUID(),
    rid: 'r0',
    contact: 'demo@example.org',
  }
  const a = await call('/reservations', request)
  if (a.id !== (await call('/reservations', request)).id) throw Error('Booking replay failed')
  await call('/reservations/' + a.id + '/cancel', {})
  await call('/me', undefined, 'DELETE')
  removed = true
} finally {
  if (created && !removed) await provider.send(new AdminDeleteUserCommand({ Username, UserPoolId }))
}
