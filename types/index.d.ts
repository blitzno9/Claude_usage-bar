export type Limit = { percent: number; resetsAt?: string }

export type Snapshot = {
  model?: string
  context?: number
  fiveHour?: Limit
  sevenDay?: Limit
}

/**
 * The mod's own version and what GitHub's latest release says.
 * `status`: `idle` nothing under way; `updating` the button was pressed;
 * `done` the files are updated and wait for a restart; `failed` see `message`.
 */
export type UpdateInfo = {
  current?: string
  latest?: string
  status: 'idle' | 'updating' | 'done' | 'failed'
  message?: string
}

declare module 'claude-code' {
  interface PluginState {
    'usagebar-cc-ljm': { snapshot: Snapshot; update: UpdateInfo }
  }
}
