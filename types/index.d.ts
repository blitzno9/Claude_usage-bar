export type Limit = { percent: number; resetsAt?: string }

export type Snapshot = {
  model?: string
  context?: number
  fiveHour?: Limit
  sevenDay?: Limit
}

declare module 'claude-code' {
  interface PluginState {
    'LJM-UsageBar-CC': { snapshot: Snapshot }
  }
}
