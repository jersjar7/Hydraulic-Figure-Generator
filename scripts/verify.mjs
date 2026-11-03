import { spawn } from 'node:child_process'
import { mkdirSync, createWriteStream } from 'node:fs'
import { join } from 'node:path'

const tasks = { lint: 120, 'check:architecture': 120, 'test:unit': 180, 'test:ui': 180, build: 180, 'test:e2e': 240 }
const requested = process.argv.slice(2)
const selected = requested.length ? requested : Object.keys(tasks)
if (!process.env.npm_execpath || selected.some((name) => !(name in tasks))) {
  console.error(`Use npm run verify -- [${Object.keys(tasks).join(' ')}]`)
  process.exit(1)
}
const directory = join('.verification', new Date().toISOString().replaceAll(':', '-'))
mkdirSync(directory, { recursive: true })
for (const name of selected) {
  const logPath = join(directory, `${name.replaceAll(':', '-')}.log`)
  const log = createWriteStream(logPath)
  console.log(`Running ${name} (deadline ${tasks[name]}s); log: ${logPath}`)
  let child
  try {
    child = spawn(process.execPath, [process.env.npm_execpath, 'run', name], {
      windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (error) {
    await new Promise((resolve) => log.end(`${error}\n`, resolve))
    console.error(`Cannot start ${name}. Read ${logPath}`)
    process.exit(1)
  }
  child.stdout.pipe(log, { end: false })
  child.stderr.pipe(log, { end: false })
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    log.write(`\nDEADLINE: ${name} exceeded ${tasks[name]} seconds.\n`)
    if (process.platform === 'win32') {
      spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
    } else {
      process.kill(-child.pid, 'SIGKILL')
    }
  }, tasks[name] * 1000)
  const code = await new Promise((resolve) => {
    child.once('error', (error) => { log.write(`${error}\n`); resolve(1) })
    child.once('close', (exitCode) => resolve(exitCode ?? 1))
  })
  clearTimeout(timer)
  await new Promise((resolve) => log.end(resolve))
  if (code !== 0 || timedOut) {
    console.error(`${name} ${timedOut ? 'timed out' : 'failed'}. Read ${logPath}`)
    process.exit(1)
  }
  console.log(`Passed ${name}`)
}
