import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
const USAGE = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
const O = 'claude-opus-5-5'
const S = 'claude-sonnet-5-6'
function engine(on: Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[1], tokens: number, replyFor: (prompt: string) => string) {
  on('session.messages', () => ({ value: [{ role: 'assistant', text: '', toolUses: [] }] }))
  const sent: string[] = []
  const shown: string[] = []
  mock.store(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'auto-modell' } }))
  on('ui.status', (_, e) => { shown.push(JSON.stringify(e)); return { value: undefined } })
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens, window: 200000 }, rateLimits: [] } }))
  on('model.complete', (_, e) => ({ value: { isAnswered: true, text: replyFor(e.prompt), usage: USAGE } }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_, e) {
    sent.push(e.model + ' ' + e.effort)
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: { ...USAGE, model: e.model === 'opus' ? 'claude-opus-5-6-20261101' : e.model } }
  })
  on('turn.complete', () => ({ text: '' }))
  return { sent, shown }
}
let n = 0
async function turn($: Engine, text: string, model = O, agentId?: string) {
  const turnId = 't' + (++n)
  await $.turn.start({ turnId, text, agentId })
  const stream = $.turn.step({ turnId, index: 0, model, effort: 'xhigh', messageCount: 1, agentId })
  for await (const _ of stream) {}
  await stream.result
  await $.turn.complete({ turnId, answer: '', durationMs: 1, isAborted: false, reason: 'answer', agentId })
}
test('Stufen und tatsächliche Opus-Version', async ($, on) => {
  const { sent, shown } = engine(on, 1000, p => p.includes('Konzept') ? 'deep' : p.includes('Backup') ? 'secure' : 'standard')
  await turn($, 'Wie viel Uhr ist es?')
  await turn($, 'Erstelle eine Testdatei')
  await turn($, 'Entwirf ein Konzept')
  await turn($, 'Ändere das Backup')
  expect(sent).toEqual(['haiku undefined','sonnet medium','opus high','opus high'])
  expect(shown.some(x => x.includes('opus 5.6'))).toEqual(true)
})
test('Cache erhalten, nach drei einfachen Anfragen absteigen', async ($, on) => {
  const { sent } = engine(on, 100000, () => 'standard')
  await turn($, 'Wie viel Uhr ist es?')
  await turn($, 'Wie viel Uhr ist es?')
  await turn($, 'Wie viel Uhr ist es?')
  expect(sent).toEqual(['opus low','opus low','haiku undefined'])
})
test('Unklare Klassifikation lässt Menümodell unangetastet', async ($, on) => {
  const { sent } = engine(on, 1000, () => 'unknown')
  await turn($, 'Testanfrage', S)
  expect(sent).toEqual([S + ' xhigh'])
})

test('90k ist die Abstiegsschwelle, Upgrade bei 100k sofort', async ($, on) => {
  const { sent } = engine(on, 90000, () => 'deep')
  await turn($, 'Wie viel Uhr ist es?')
  await turn($, 'Entwirf ein Konzept', S)
  expect(sent).toEqual(['haiku undefined', 'opus high'])
})
test('Upgrade über der Cachegrenze sofort', async ($, on) => {
  const { sent } = engine(on, 100000, () => 'deep')
  await turn($, 'Entwirf ein Konzept', S)
  expect(sent).toEqual(['opus high'])
})
test('Subagent bleibt unverändert', async ($, on) => {
  const { sent } = engine(on, 1000, () => 'deep')
  await turn($, 'Entwirf ein Konzept', S, 'helper')
  expect(sent).toEqual([S + ' xhigh'])
})
test('Änderungsauftrag kann nicht zu leicht eingestuft werden', async ($, on) => {
  const { sent } = engine(on, 1000, () => 'light')
  await turn($, 'Erstelle eine Testdatei')
  expect(sent).toEqual(['sonnet medium'])
})
test('Sonderfenster und Fable bleiben erhalten', async ($, on) => {
  const { sent } = engine(on, 1000, () => 'deep')
  await turn($, 'Entwirf ein Konzept', S + '[1m]')
  await turn($, 'Entwirf ein Konzept', 'claude-fable-5-2')
  expect(sent).toEqual([S + '[1m] high','fable high'])
})
test('Folgeantwort wird neu auf normal eingestuft', async ($, on) => {
  const { sent } = engine(on, 1000, () => 'deep')
  await turn($, 'Entwirf ein Konzept')
  await turn($, 'ja')
  expect(sent).toEqual(['opus high','sonnet medium'])
})
test('Fehlende Klassifikation lässt unspezifischen Auftrag unverändert; Sicherheits-Hinweis stuft hoch', async ($, on) => {
  const { sent } = engine(on, 1000, () => 'unknown')
  await turn($, 'Testanfrage', S)
  await turn($, 'Ändere das Backup', S)
  expect(sent).toEqual([S + ' xhigh','opus high'])
})
test('Aus- und Einschalten: Menümodell unverändert, danach Router wieder aktiv', async ($, on) => {
  const { sent } = engine(on, 1000, () => 'standard')
  const off = await $.command.run({ command: 'auto-modell', args: 'off', origin: { kind: 'composer' }, presentation: {isFullscreen: false, columns: 80} })
  expect((off.text ?? '').includes('aus')).toEqual(true)
  await turn($, 'Wie viel Uhr ist es?')
  const enabled = await $.command.run({ command: 'auto-modell', args: 'on', origin: { kind: 'composer' }, presentation: {isFullscreen: false, columns: 80} })
  expect((enabled.text ?? '').includes('an')).toEqual(true)
  await turn($, 'Wie viel Uhr ist es?')
  expect(sent).toEqual([O + ' xhigh', 'haiku undefined'])
})
