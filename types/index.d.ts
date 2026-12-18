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
  /** The release `status` is about; a status for another one is ignored. */
  target?: string
  /** True where the plugin folder is watched, so an update loads in this session. */
  reloadsInSession?: boolean
  message?: string
}

declare module 'claude-code' {
  interface PluginState {
    'usagebar-cc-ljm': { snapshot: Snapshot; update: UpdateInfo }
  }
}
