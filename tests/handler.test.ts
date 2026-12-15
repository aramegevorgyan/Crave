import { it, expect, vi } from 'vitest'
it('answers browser preflight without granting a protected read', async () => {
  vi.stubEnv('TABLE', 'test')
  vi.stubEnv('POOL', 'eu-north-1_Example')
  vi.stubEnv('CLIENT', 'publicclientid')
  const { handler } = await import('../backend/lambda')
  const event = (method: string) => ({ requestContext: { http: { method } }, rawPath: '/me' })
  expect((await handler(event('OPTIONS'))).statusCode).toBe(204)
  expect((await handler(event('GET'))).statusCode).toBe(401)
  expect((await handler({ ...event('GET'), headers: { 'x-demo': 'admin' } })).statusCode).toBe(401)
  vi.unstubAllEnvs()
})
