import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const next = fileURLToPath(import.meta.resolve('next/dist/bin/next'))
const children = [
  ['--import', 'tsx', 'backend/local.ts'],
  [next, 'dev', 'apps/web', '--webpack', '-H', '127.0.0.1'],
].map((args) => spawn(process.execPath, args, { stdio: 'inherit' }))

let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM')
  }
}
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
for (const child of children) {
  child.on('exit', (code) => stop(code ?? 1))
  child.on('error', (error) => {
    console.error(error.message)
    stop(1)
  })
}
