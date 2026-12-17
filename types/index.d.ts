export type Limit = { percent: number; resetsAt?: string }

export type Snapshot = {
  model?: string
  context?: number
  fiveHour?: Limit
  sevenDay?: Limit
}

declare module 'claude-code' {
  interface PluginState {
    'usagebar-cc-ljm': { snapshot: Snapshot }
  }
}
