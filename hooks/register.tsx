import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { Limit, Snapshot } from '../types'

const snapshot = atom({ plugin: 'usagebar-cc-ljm', key: 'snapshot' } as const, {})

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
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" flexWrap="wrap">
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
    )
  })
}
