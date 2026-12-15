import { spawn } from 'node:child_process'
const children = ['api', 'web'].map((k) =>
  spawn('npm', ['run', k], { stdio: 'inherit', detached: true })
)
function stop() {
  for (const c of children)
    try {
      process.kill(-c.pid, 'SIGTERM')
    } catch {}
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
children.forEach((c) => c.on('exit', stop))
