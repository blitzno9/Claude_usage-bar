import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { Limit, Snapshot, UpdateInfo } from '../types'

const snapshot = atom({ plugin: 'usagebar-cc-ljm', key: 'snapshot' } as const, {})
const updateInfo = atom({ plugin: 'usagebar-cc-ljm', key: 'update' } as const, { status: 'idle' } as UpdateInfo)

/** How often GitHub is asked for a newer release. */
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000

/** `v1.2.3` or `1.2.3` -> [1, 2, 3]; undefined for anything else. */
function parseVersion(text: string | undefined): number[] | undefined {
  const match = text?.trim().match(/^v?(\d+)\.(\d+)\.(\d+)$/)
  return match ? match.slice(1, 4).map(Number) : undefined
}

/** True when `latest` is a higher version than `current`. */
export function isNewer(latest: string | undefined, current: string | undefined): boolean {
  const a = parseVersion(latest)
  const b = parseVersion(current)
  if (!a || !b) return false
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return (a[i] ?? 0) > (b[i] ?? 0)
  }
  return false
}

/**
 * The command that runs the updater: `update.ps1` on Windows, `update.sh`
 * elsewhere (a cloud session's Linux container). A Windows root has a drive
 * letter or a `\`; any other is POSIX.
 */
export function updaterArgv(root: string, args: readonly string[]): string[] {
  if (/^[A-Za-z]:|\\/.test(root)) {
    const script = `${root}\\scripts\\update.ps1`
    return ['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...args]
  }
  return ['sh', `${root}/scripts/update.sh`, ...args]
}

/** Runs the updater and reads its one-line answer: `LATEST v…`, `OK …` or `ERR …`. */
async function runUpdater($: EngineInterface, args: string[], timeoutMs: number) {
  const { stdout } = await $.process.run(updaterArgv($.plugin.root, args), { cwd: $.plugin.root, timeoutMs })
  const line = stdout.trim().split(/\r?\n/).pop() ?? ''
  const space = line.indexOf(' ')
  return space < 0 ? { kind: line, text: '' } : { kind: line.slice(0, space), text: line.slice(space + 1) }
}

/** Never throws, like every read here: a failure leaves the bar as it was. */
async function readCurrentVersion($: EngineInterface) {
  try {
    const manifest = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`))
    const version = parseVersion(manifest.version) ? `v${String(manifest.version).replace(/^v/, '')}` : undefined
    // A watched plugin folder (the cloud setup turns it on) reloads the mod
    // in this session once the update has changed its files.
    const reloadsInSession = (await $.env.get('CLAUDE_CODE_PLUGIN_DIR_WATCH').catch(() => undefined)) === '1'
    await update($, updateInfo, info => ({ ...info, current: version, reloadsInSession }))
  } catch {
    // No version shown.
  }
}

async function checkLatest($: EngineInterface) {
  try {
    const { kind, text } = await runUpdater($, ['-Check'], 60_000)
    if (kind !== 'LATEST' || !parseVersion(text)) return
    await update($, updateInfo, info => (info.latest === text ? info : { ...info, latest: text }))
  } catch {
    // No network, no gh: no button, and the next check tries again.
  }
}

async function applyUpdate($: EngineInterface) {
  const info = await read($, updateInfo)
  if (!info.latest || (info.status === 'updating' && info.target === info.latest)) return
  const tag = info.latest
  await update($, updateInfo, (value): UpdateInfo => ({ ...value, status: 'updating', target: tag, message: undefined }))
  let next: Pick<UpdateInfo, 'status' | 'message'>
  try {
    const { kind, text } = await runUpdater($, ['-Apply', tag], 600_000)
    next = kind === 'OK' ? { status: 'done', message: text } : { status: 'failed', message: text || '업데이트하지 못했습니다.' }
  } catch {
    next = { status: 'failed', message: '업데이트 도우미를 실행하지 못했습니다.' }
  }
  await update($, updateInfo, value => ({ ...value, ...next })).catch(() => undefined)
  $.ui.toast(next.message ?? (next.status === 'done' ? '업데이트했습니다.' : '업데이트하지 못했습니다.'))
}

/** `claude-sonnet-5-5[1m]` -> `Sonnet 5.5 (1M)` */
function modelName(id: string): string {
  const match = id.match(/claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/)
  if (!match) return id
  const [, family = '', major, minor] = match
  const name = family.charAt(0).toUpperCase() + family.slice(1)
  const version = minor ? `${major}.${minor}` : major
  return `${name} ${version}${id.includes('[1m]') ? ' (1M)' : ''}`
}

function toLimit(limits: readonly SessionRateLimit[], kind: string): Limit | undefined {
  const found = limits.find(limit => limit.kind === kind)
  return found && { percent: found.percentUsed, resetsAt: found.resetsAt }
}

function colorOf(percent: number | undefined) {
  if (percent === undefined) return 'inactive'
  if (percent >= 90) return 'error'
  return percent >= 70 ? 'warning' : 'success'
}

// Rounded down, so the figure never reads 70 or 90 while the color says less.
const percentText = (percent: number | undefined) =>
  percent === undefined ? '--' : `${Math.floor(percent)}%`

function resetText(iso: string | undefined, withDate: boolean): string {
  const at = iso ? new Date(iso) : undefined
  if (!at || Number.isNaN(at.getTime())) return '--'
  const two = (n: number) => String(n).padStart(2, '0')
  const time = `${two(at.getHours())}:${two(at.getMinutes())}`
  return withDate ? `${at.getMonth() + 1}/${at.getDate()} ${time}` : time
}

type Usage = { context: { percent?: number }; rateLimits: readonly SessionRateLimit[] }

const usagePart = (usage: Usage): Snapshot => ({
  context: usage.context.percent,
  fiveHour: toLimit(usage.rateLimits, 'five_hour'),
  sevenDay: toLimit(usage.rateLimits, 'seven_day'),
})

// What the stored snapshot holds, as this copy of the module last read or
// wrote it. A reload starts it over, and the first `save` reads the store.
let known: Snapshot | undefined

const sameAs = (a: Snapshot, b: Snapshot) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Merges `part` into the stored snapshot. Unchanged figures cost no call at
 * all, so an idle session neither touches the store nor redraws. Never throws:
 * this mod only displays, so a failure here must not reach another mod's
 * chain or the session.
 */
async function save($: EngineInterface, part: Snapshot) {
  try {
    known ??= await read($, snapshot)
    if (sameAs(known, { ...known, ...part })) return
    known = await update($, snapshot, value => ({ ...value, ...part }))
  } catch {
    known = undefined // Read the store afresh next time; keep the last figures on screen.
  }
}

// The last model id seen, so the timer formats and saves only on a switch.
let lastModelId: string | undefined

async function checkModel($: EngineInterface) {
  try {
    const id = await $.session.model()
    if (id === lastModelId) return
    lastModelId = id
    await save($, { model: id ? modelName(id) : undefined })
  } catch {
    // Try again on the next tick.
  }
}

// Every hook passes the event on unchanged and first, so other mods and the
// engine see exactly what they would without this mod; it only reads.
export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const usage = await $.session.usage().catch(() => undefined)
    if (usage) await save($, usagePart(usage))
    await checkModel($)
    // A model switch raises no event, so the model alone is read on a timer:
    // one call a tick, and nothing more unless it changed. The usage figures
    // come with each `session.measure` and cost no call.
    $.clock.every(3000, () => checkModel($))
    // The version comes from this mod's own manifest; GitHub is asked off the
    // start's path, so a slow network never holds up the first prompt.
    await readCurrentVersion($)
    $.clock.after(0, () => void checkLatest($))
    $.clock.every(CHECK_EVERY_MS, () => void checkLatest($))
    return result
  })

  on('session.measure', async ($, e, next) => {
    const result = await next(e)
    await save($, usagePart(e))
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const { model, context, fiveHour, sevenDay } = await read($, snapshot)
    const info = await read($, updateInfo)
    const { current, latest } = info
    const { Box, Button, Text } = $.ui.resolve(e)
    // Once the new version is loaded (a reload in the same session, or a
    // restart), `current` catches up with `latest` and the update's own
    // status no longer applies; nor does one that was for another release.
    const pending = isNewer(latest, current)
    const status = pending && info.target === latest ? info.status : 'idle'
    const canUpdate = pending && status !== 'done'

    const right = (
      <Box flexDirection="row">
        {status === 'updating' && <Text dimColor>업데이트 중… </Text>}
        {status === 'done' && (
          <Text color="success">
            {latest} 받음 · {info.reloadsInSession ? '곧 적용됩니다' : '다시 시작하면 적용'}{' '}
          </Text>
        )}
        {canUpdate && status !== 'updating' && (
          <Button
            key="update"
            variant="primary"
            label={status === 'failed' ? `업데이트 다시 시도 ${latest}` : `업데이트 ${latest}`}
            onPress={() => {
              // Off the press's own dispatch: an update may take a while.
              $.clock.after(0, () => void applyUpdate($))
            }}
          />
        )}
        <Text dimColor>{canUpdate || status === 'done' ? ' ' : ''}{current ?? ''}</Text>
      </Box>
    )

    return (
      <Box flexDirection="row" justifyContent="space-between">
        <Box flexDirection="row" flexWrap="wrap" flexShrink={1}>
        <Text>{model ?? '--'}</Text>
        <Text dimColor>{' | '}</Text>
        <Text>
          컨텍스트 <Text color={colorOf(context)}>{percentText(context)}</Text>
        </Text>
        <Text dimColor>{' | '}</Text>
        <Text>
          5시간 <Text color={colorOf(fiveHour?.percent)}>{percentText(fiveHour?.percent)}</Text>
          <Text dimColor> (리셋 {resetText(fiveHour?.resetsAt, false)})</Text>
        </Text>
        <Text dimColor>{' | '}</Text>
        <Text>
          7일 <Text color={colorOf(sevenDay?.percent)}>{percentText(sevenDay?.percent)}</Text>
          <Text dimColor> (리셋 {resetText(sevenDay?.resetsAt, true)})</Text>
        </Text>
        </Box>
        {right}
      </Box>
    )
  })
}
