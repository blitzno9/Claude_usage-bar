import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { Limit, Snapshot } from '../types'

const snapshot = atom({ plugin: 'LJM-UsageBar-CC', key: 'snapshot' } as const, {})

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

/**
 * Merges `part` into the stored snapshot, writing only on a change so an idle
 * session redraws nothing. Never throws: this mod only displays, so a failure
 * here must not reach another mod's chain or the session.
 */
async function save($: EngineInterface, part: Snapshot) {
  try {
    const current = await read($, snapshot)
    const merged = { ...current, ...part }
    if (JSON.stringify(current) !== JSON.stringify(merged)) {
      await update($, snapshot, value => ({ ...value, ...part }))
    }
  } catch {
    // Keep the last figures on screen.
  }
}

async function readModel($: EngineInterface): Promise<Snapshot> {
  try {
    const id = await $.session.model()
    return { model: id ? modelName(id) : undefined }
  } catch {
    return {}
  }
}

// Every hook passes the event on unchanged and first, so other mods and the
// engine see exactly what they would without this mod; it only reads.
export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const usage = await $.session.usage().catch(() => undefined)
    await save($, { ...(await readModel($)), ...(usage ? usagePart(usage) : {}) })
    // A model switch raises no event, so only the model is read on a timer;
    // the usage figures come with each `session.measure` and cost no call.
    $.clock.every(3000, async () => save($, await readModel($)))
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
