export type Tier = 'einfach' | 'normal' | 'schwer' | 'sicher'
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type Decision = { tier: Tier; model: string; effort: Effort; note?: string; used?: string }
declare module 'claude-code' {
  interface PluginState {
    'auto-modell': { last: Decision | null }
  }
}
