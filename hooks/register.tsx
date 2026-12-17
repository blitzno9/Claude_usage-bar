import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { Limit, Snapshot } from '../types'

const snapshot = atom({ plugin: 'usage-bar', key: 'snapshot' } as const, {})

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

async function refresh($: EngineInterface) {
  const [id, usage] = await Promise.all([$.session.model(), $.session.usage()])
  const next: Snapshot = {
    model: id ? modelName(id) : undefined,
    context: usage.context.percent,
    fiveHour: toLimit(usage.rateLimits, 'five_hour'),
    sevenDay: toLimit(usage.rateLimits, 'seven_day'),
  }
  // Written only on a change, so an idle session redraws nothing.
  if (JSON.stringify(await read($, snapshot)) !== JSON.stringify(next)) {
    await update($, snapshot, () => next)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refresh($)
    // A model switch raises no measurement, so look again every few seconds.
    $.clock.every(3000, () => refresh($))
    return result
  })

  on('session.measure', async ($, e, next) => {
    await refresh($)
    return next(e)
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
