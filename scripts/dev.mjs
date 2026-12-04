import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const isWindows = process.platform === 'win32'

const apps = [
  { name: 'FRONTEND', cwd: path.join(rootDir, 'client') },
  { name: 'BACKEND', cwd: path.join(rootDir, 'salonbook-server') },
]

const children = new Map()
let shuttingDown = false

function prefixLines(child, name, stream) {
  let buffer = ''
  stream.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.trim()) process.stdout.write(`[${name}] ${line}\n`)
    }
  })
  stream.on('end', () => {
    if (buffer.trim()) process.stdout.write(`[${name}] ${buffer}\n`)
  })
}

function killChild(child) {
  if (!child || child.killed) return
  if (isWindows) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    child.kill('SIGTERM')
    setTimeout(() => {
      if (!child.killed) child.kill('SIGKILL')
    }, 3000).unref()
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children.values()) killChild(child)
  setTimeout(() => process.exit(exitCode), isWindows ? 1200 : 600).unref()
}

for (const app of apps) {
  const command = isWindows ? 'cmd.exe' : 'npm'
  const args = isWindows ? ['/d', '/s', '/c', 'npm run dev'] : ['run', 'dev']
  const child = spawn(command, args, {
    cwd: app.cwd,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  children.set(app.name, child)
  prefixLines(child, app.name, child.stdout)
  prefixLines(child, app.name, child.stderr)

  child.on('error', (error) => {
    process.stderr.write(`[${app.name}] failed to start: ${error.message}\n`)
    shutdown(1)
  })

  child.on('exit', (code, signal) => {
    if (shuttingDown) return
    process.stdout.write(
      `[${app.name}] exited${code !== null ? ` with code ${code}` : ''}${signal ? ` (${signal})` : ''}\n`
    )
    shutdown(code ?? (signal ? 1 : 0))
  })
}

process.on('SIGINT', () => shutdown(130))
process.on('SIGTERM', () => shutdown(143))
