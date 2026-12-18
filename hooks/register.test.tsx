import type { On, SessionMeasureInput } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import { updaterArgv } from './register'

const BAND = {
  plugin: 'usagebar-cc-ljm',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const

test('shows -- before any value arrives', async ($, on) => {
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /컨텍스트 --/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /5시간 -- \(리셋 --\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /7일 -- \(리셋 --\)/ })).toBeDefined()
  await ui.unmount()
})

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

test('shows the model and the figures', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.model', () => ({ value: 'claude-sonnet-5-5' }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200000, percent: 10 }, rateLimits: [] },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.start(START)
  // A later measurement brings new figures without another usage call.
  await $.session.measure({
    context: { window: 200000, percent: 42 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 75.5, resetsAt: '2026-12-17T10:00:00Z' },
      { kind: 'seven_day', percentUsed: 93 },
    ],
    changed: ['context', 'rateLimits'],
  })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /Sonnet 5\.5/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /컨텍스트 42%/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /5시간 75%/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /7일 93%/ })).toBeDefined()
    await ui.unmount()
  }
})

test('passes events on unchanged, even when its own reads fail', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.model', () => {
    throw new Error('no model')
  })
  on('session.usage', () => {
    throw new Error('no usage')
  })
  let seen: unknown
  on('session.measure', (_, e) => {
    seen = e
    return { changed: e.changed }
  })

  expect(await $.session.start(START)).toEqual({ cwd: '/' })
  const input: SessionMeasureInput = { context: { window: 100, percent: 5 }, rateLimits: [], changed: ['context'] }
  expect(await $.session.measure(input)).toEqual({ changed: ['context'] })
  expect(seen).toEqual(input)

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /컨텍스트 5%/ })).toBeDefined()
  await ui.unmount()
})

test('an idle tick costs one model read and no write', async ($, on) => {
  const clock = mock.clock(on)
  let model = 'claude-sonnet-5-5'
  let modelReads = 0
  let usageReads = 0
  let writes = 0
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.model', () => {
    modelReads += 1
    return { value: model }
  })
  on('session.usage', () => {
    usageReads += 1
    return { value: { startedAt: 0, context: { window: 100, percent: 5 }, rateLimits: [] } }
  })
  on('state.set', ($, e, next) => {
    writes += 1
    return next(e)
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.start(START)
  const afterStart = { modelReads, usageReads, writes }

  // Ten idle ticks: the model is read, nothing is written, usage is not asked.
  await clock.advance(30000)
  expect(modelReads - afterStart.modelReads).toBe(10)
  expect(usageReads).toBe(afterStart.usageReads)
  expect(writes).toBe(afterStart.writes)

  // A switch is written once, on the next tick.
  model = 'claude-opus-5-5'
  await clock.advance(3000)
  expect(writes).toBe(afterStart.writes + 1)

  // A measurement that repeats what is stored writes nothing.
  const same: SessionMeasureInput = { context: { window: 100, percent: 5 }, rateLimits: [], changed: ['context'] }
  await $.session.measure(same)
  expect(writes).toBe(afterStart.writes + 1)

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Opus 5\.5/ })).toBeDefined()
  await ui.unmount()
})

/** Hooks standing for the engine: a manifest at `version`, and an updater whose answers the test sets. */
function updaterWorld(on: On, version: string | (() => string)) {
  const calls: string[][] = []
  const answers: Record<string, string> = { '-Check': 'LATEST v0.1.0', '-Apply': 'OK 업데이트했습니다.' }
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.model', () => ({ value: 'claude-sonnet-5-5' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 100 }, rateLimits: [] } }))
  on('fs.read', () => ({ value: JSON.stringify({ name: 'usagebar-cc-ljm', version: typeof version === 'string' ? version : version() }) }))
  on('process.run', (_, e) => {
    const args = e.argv.slice(e.argv.findIndex(a => a === '-Check' || a === '-Apply'))
    calls.push(args)
    const stdout = (answers[args[0] ?? ''] ?? 'ERR ?') + '\n'
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('ui.toast', () => ({ value: undefined }))
  return { calls, answers }
}

test('shows its version at the right, and no button when up to date', async ($, on) => {
  const clock = mock.clock(on)
  updaterWorld(on, '0.1.0')
  await $.session.start(START)
  await clock.settle()

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^v0\.1\.0$/ })).toBeDefined()
  expect(await ui.find({ key: 'update' })).toBeUndefined()
  await ui.unmount()
})

test('a newer release shows a button that updates', async ($, on) => {
  const clock = mock.clock(on)
  const world = updaterWorld(on, '0.1.0')
  world.answers['-Check'] = 'LATEST v0.2.0'
  await $.session.start(START)
  await clock.settle()

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ key: 'update' })).toBeDefined()
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'update' })
  await clock.settle()
  expect(world.calls.some(args => args[0] === '-Apply' && args[1] === 'v0.2.0')).toBe(true)
  expect(await ui.find({ key: 'update' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /v0\.2\.0 받음 · 다시 시작하면 적용/ })).toBeDefined()
  await ui.unmount()
})

test('a failed update offers to try again', async ($, on) => {
  const clock = mock.clock(on)
  const world = updaterWorld(on, '0.1.0')
  world.answers['-Check'] = 'LATEST v0.2.0'
  world.answers['-Apply'] = 'ERR 수정 중인 파일이 있어 업데이트를 멈췄습니다.'
  await $.session.start(START)
  await clock.settle()

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'update' })
  await clock.settle()
  expect((await ui.find({ key: 'update' }))?.text).toMatch(/다시 시도/)
  await ui.unmount()
})

test('an older or equal release shows no button', async ($, on) => {
  const clock = mock.clock(on)
  const world = updaterWorld(on, '0.2.0')
  world.answers['-Check'] = 'LATEST v0.1.9'
  await $.session.start(START)
  await clock.settle()
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ key: 'update' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^v0\.2\.0$/ })).toBeDefined()
  await ui.unmount()
})

test('once the new version is loaded in the same session, the band shows it and nothing else', async ($, on) => {
  const clock = mock.clock(on)
  let version = '0.1.3'
  const world = updaterWorld(on, () => version)
  world.answers['-Check'] = 'LATEST v0.1.4'
  await $.session.start(START)
  await clock.settle()

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'update' })
  await clock.settle()
  expect(await ui.find({ type: 'Text', text: /v0\.1\.4 받음/ })).toBeDefined()

  // The watched folder reloads the mod: session.start runs again on the new files.
  version = '0.1.4'
  await $.session.start(START)
  await clock.settle()
  expect(await ui.find({ type: 'Text', text: /받음/ })).toBeUndefined()
  expect(await ui.find({ key: 'update' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^v0\.1\.4$/ })).toBeDefined()

  // A later release gets a fresh button, not the old "done".
  world.answers['-Check'] = 'LATEST v0.1.5'
  await $.session.start(START) // stands for the 6-hour check
  await clock.settle()
  expect((await ui.find({ key: 'update' }))?.text).toMatch(/^업데이트 v0\.1\.5$/)
  await ui.unmount()
})

test('where the plugin folder is watched, the band says the update applies soon', async ($, on) => {
  const clock = mock.clock(on)
  const world = updaterWorld(on, '0.1.4')
  world.answers['-Check'] = 'LATEST v0.1.5'
  on('env.get', (_, e) => ({ value: e.name === 'CLAUDE_CODE_PLUGIN_DIR_WATCH' ? '1' : undefined }))
  await $.session.start(START)
  await clock.settle()

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'update' })
  await clock.settle()
  expect(await ui.find({ type: 'Text', text: /v0\.1\.5 받음 · 곧 적용됩니다/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /다시 시작/ })).toBeUndefined()
  await ui.unmount()
})

test('runs update.sh in a Linux cloud container and update.ps1 on Windows', () => {
  expect(updaterArgv('/root/.claude/usagebar-cc-ljm', ['-Check'])).toEqual([
    'sh',
    '/root/.claude/usagebar-cc-ljm/scripts/update.sh',
    '-Check',
  ])
  const windows = updaterArgv('C:\\mods\\usagebar-cc-ljm', ['-Apply', 'v0.1.2'])
  expect(windows[0]).toBe('powershell.exe')
  expect(windows.slice(-3)).toEqual(['C:\\mods\\usagebar-cc-ljm\\scripts\\update.ps1', '-Apply', 'v0.1.2'])
})

test('leaves the band to a survey', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>survey</Text>
  })
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true }, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /컨텍스트/ })).toBeUndefined()
  await ui.unmount()
})
