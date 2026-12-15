import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { service, type Identity } from './api'
import { Local } from './store'
if (process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NODE_ENV === 'production')
  throw Error('Local development only')
const api = service(
  new Local('.local/db.json'),
  existsSync('.local/catalog.json')
    ? JSON.parse(readFileSync('.local/catalog.json', 'utf8'))
    : undefined
)
const roles: Record<string, Identity> = {
  customer: { uid: 'customer', role: 'customer' },
  manager: { uid: 'manager', role: 'manager', rid: 'r0' },
  admin: { uid: 'admin', role: 'admin' },
  second: { uid: 'second', role: 'customer' },
}
createServer(async (req, res) => {
  const origin = req.headers.origin || ''
  if (!/^http:\/\/(localhost|127\.0\.0\.1):(3000|3100)$/.test(origin) && origin) {
    res.writeHead(403).end()
    return
  }
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Headers', 'content-type,x-guest,x-demo,authorization')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end()
    return
  }
  try {
    let text = ''
    for await (const buf of req) {
      text += buf
      if (text.length > 32000) throw Error()
    }
    const role = String(req.headers['x-demo'])
    const user = Object.hasOwn(roles, role)
      ? roles[role]
      : { uid: 'guest-' + req.headers['x-guest'], role: 'guest' as const }
    const result = await api({
      method: req.method!,
      path: req.url!,
      body: text ? JSON.parse(text) : {},
      user,
    })
    res.writeHead(result.status).end(JSON.stringify(result.body))
  } catch {
    res.writeHead(400).end('{"error":"Check request format."}')
  }
}).listen(4000, '127.0.0.1', () => console.log('Local demo API on 127.0.0.1:4000'))
