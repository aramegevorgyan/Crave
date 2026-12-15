import { CognitoJwtVerifier } from 'aws-jwt-verify'
import {
  CognitoIdentityProviderClient,
  DeleteUserCommand,
} from '@aws-sdk/client-cognito-identity-provider'
import { service, type Identity } from './api'
import { Dynamo } from './store'
import { digest } from './booking'
import { z } from 'zod'
const env = process.env
if (!env.TABLE || !env.POOL || !env.CLIENT) throw Error('Missing configuration')
const verify = CognitoJwtVerifier.create({
  userPoolId: env.POOL,
  clientId: env.CLIENT,
  tokenUse: 'access',
})
const api = service(new Dynamo(env.TABLE))
const response = (statusCode: number, payload: any) => ({
  statusCode,
  headers: {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  },
  body: JSON.stringify(payload),
})
export async function handler(event: any) {
  // The HTTP API default route can forward preflights without a guest ID or token.
  // API Gateway applies the single-origin CORS policy to this empty response.
  if (event.requestContext.http.method === 'OPTIONS') return { statusCode: 204, body: '' }
  if (event.isBase64Encoded || event.body?.length > 32000)
    return response(413, { error: 'Please shorten the request.' })
  const token = event.headers?.authorization?.replace(/^Bearer /, '')
  let user: Identity
  try {
    if (token) {
      const claims = await verify.verify(token),
        groups = claims['cognito:groups'] || [],
        rid = groups.find((g) => /^manager-r\d+$/.test(g))?.slice(8)
      user = {
        uid: claims.sub,
        role: groups.includes('admin') ? 'admin' : rid ? 'manager' : 'customer',
        rid,
        deleteAccount: async () => {
          await new CognitoIdentityProviderClient({}).send(
            new DeleteUserCommand({ AccessToken: token })
          )
        },
      }
    } else {
      const guest = event.headers?.['x-guest']
      if (!z.uuid().safeParse(guest).success && event.rawPath !== '/health') throw Error()
      user = { uid: 'guest-' + digest(guest || 'health'), role: 'guest' }
    }
  } catch {
    return response(401, { error: 'Session expired. Please sign in again.' })
  }
  let body
  try {
    body = JSON.parse(event.body || '{}')
  } catch {
    return response(400, { error: 'Check the request format.' })
  }
  const result = await api({
    method: event.requestContext.http.method,
    path: event.rawPath + '?' + event.rawQueryString,
    user,
    body,
  })
  return response(result.status, result.body)
}
