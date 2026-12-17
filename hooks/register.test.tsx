import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'usage-bar',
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

test('shows the model and the figures', async ($, on) => {
  on('session.model', () => ({ value: 'claude-sonnet-5-5' }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200000, percent: 42 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 75.5, resetsAt: '2026-12-17T10:00:00Z' },
        { kind: 'seven_day', percentUsed: 93 },
      ],
    },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure({ context: { window: 200000 }, rateLimits: [], changed: ['context'] })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /Sonnet 5\.5/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /컨텍스트 42%/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /5시간 75%/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /7일 93%/ })).toBeDefined()
    await ui.unmount()
  }
})
