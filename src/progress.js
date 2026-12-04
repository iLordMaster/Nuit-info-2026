import { applyWorkshop, workshops } from './workshops.js'
import { eras, exhibits, getEra, relics } from './data.js'
export const SAVE_KEY = 'chronos.musee.solo.v1'
export const fresh = () => ({
  version: 1,
  started: false,
  era: 0,
  room: -1,
  elapsed: 0,
  points: 0,
  mistakes: 0,
  submissions: 0,
  notes: [],
  repairs: [],
  labels: [],
  restored: [],
  taskSteps: {},
  anomalies: [],
  symbols: [],
  hints: {},
  items: {},
  log: [],
  secret: false,
  bonus: false,
  ended: false,
})
const unique = (array, id) => (array.includes(id) ? array : [...array, id])
export function museumComplete(s, era) {
  return (
    s.anomalies.includes(era) &&
    s.restored.filter((id) => getEra(id) === era).length === 4
  )
}
export function score(s) {
  return (
    s.points + (s.ended ? Math.max(0, 5000 - 2 * Math.floor(s.elapsed)) : 0)
  )
}
export function timeLabel(sec) {
  const n = Math.floor(sec)
  return [Math.floor(n / 60), n % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
}
export function restoreSave(raw) {
  try {
    const input = JSON.parse(raw)
    if (input?.version !== 1) return fresh()
    const s = fresh()
    for (const key of ['started', 'ended', 'secret', 'bonus'])
      s[key] = input[key] === true
    for (const key of ['elapsed', 'points', 'submissions', 'mistakes'])
      s[key] = Number.isFinite(input[key]) ? Math.max(0, input[key]) : 0
    for (const key of [
      'notes',
      'repairs',
      'labels',
      'restored',
      'anomalies',
      'symbols',
    ]) {
      const limit = ['anomalies', 'symbols'].includes(key) ? 4 : 16
      s[key] = [
        ...new Set(
          (Array.isArray(input[key]) ? input[key] : []).filter(
            (i) => Number.isInteger(i) && i >= 0 && i < limit,
          ),
        ),
      ]
    }
    for (const [id, steps] of workshops.entries()) {
      const n = input.taskSteps?.[id]
      if (Number.isInteger(n) && n > 0 && n < steps.length) s.taskSteps[id] = n
    }
    for (const a of relics)
      if (
        ['carried', 'sent', 'received', 'installed'].includes(
          input.items?.[a.id],
        )
      )
        s.items[a.id] = input.items[a.id]
    for (let i = 0; i < 16; i++)
      if ([1, 2].includes(input.hints?.[i])) s.hints[i] = input.hints[i]
    s.era = Number.isInteger(input.era) && eras[input.era] ? input.era : 0
    s.room =
      Number.isInteger(input.room) && getEra(input.room) === s.era
        ? input.room
        : -1
    s.log = (Array.isArray(input.log) ? input.log : [])
      .filter((s) => typeof s === 'string')
      .slice(-200)
    return s
  } catch {
    return fresh()
  }
}
function log(s, line, points = 0) {
  return {
    ...s,
    points: Math.max(0, s.points + points),
    log: [...s.log, line].slice(-200),
  }
}
export function gameReducer(s, action) {
  const { type, id, era, easy } = action
  const a = relics.find((a) => a.id === id)
  switch (type) {
    case 'workshop':
      return applyWorkshop(s, s, action, action.position)
    case 'reset':
      return fresh()
    case 'begin':
      return s.started ? s : { ...s, started: true, era: era ?? 0, room: -1 }
    case 'travel':
      return eras[era] ? { ...s, era, room: -1 } : s
    case 'room':
      return id === -1 || (exhibits[id] && getEra(id) === s.era)
        ? { ...s, room: id }
        : s
    case 'tick':
      return s.started && !s.ended
        ? { ...s, elapsed: s.elapsed + action.seconds }
        : s
    case 'note':
      return exhibits[id] ? { ...s, notes: unique(s.notes, id) } : s
    case 'error':
      return {
        ...s,
        mistakes: s.mistakes + 1,
        submissions: s.submissions + 1,
        points: Math.max(0, s.points - (easy ? 0 : 10)),
      }
    case 'hint': {
      const level = s.hints[id] || 0
      if (level >= 2) return s
      return {
        ...s,
        hints: { ...s.hints, [id]: level + 1 },
        points: Math.max(0, s.points - (level && !easy ? 25 : 0)),
      }
    }
    case 'repair':
    case 'label': {
      const key = type === 'repair' ? 'repairs' : 'labels'
      if (!s.notes.includes(id) || s[key].includes(id)) return s
      return { ...s, [key]: unique(s[key], id), submissions: s.submissions + 1 }
    }
    case 'find':
      if (!a || s.items[id] || s.room !== a.from) return s
      return log(
        { ...s, items: { ...s.items, [id]: 'carried' } },
        'Objet recueilli · ' + a.name,
      )
    case 'send':
      if (!a || s.items[id] !== 'carried' || getEra(a.to) !== era) return s
      return log(
        { ...s, items: { ...s.items, [id]: 'sent' } },
        'Transport vers ' + eras[era].period + ' · ' + a.name,
        100,
      )
    case 'receive':
      if (!a || s.items[id] !== 'sent' || s.era !== getEra(a.to)) return s
      return log(
        { ...s, items: { ...s.items, [id]: 'received' } },
        'Objet réceptionné · ' + a.name,
      )
    case 'install':
      if (!a || s.items[id] !== 'received' || s.room !== a.to) return s
      return log(
        { ...s, items: { ...s.items, [id]: 'installed' } },
        'Objet installé · ' + a.name,
        100,
      )
    case 'restore': {
      const need = relics.find((a) => a.to === id)
      if (
        !s.labels.includes(id) ||
        !s.repairs.includes(id) ||
        s.restored.includes(id) ||
        (need && s.items[need.id] !== 'installed')
      )
        return s
      return log(
        { ...s, restored: unique(s.restored, id) },
        'Exposition restaurée · ' + exhibits[id].name,
        500,
      )
    }
    case 'anomaly':
      if (s.anomalies.includes(era) || !eras[era]) return s
      return log(
        {
          ...s,
          anomalies: unique(s.anomalies, era),
          submissions: s.submissions + 1,
        },
        'Archive falsifiée retirée · ' + eras[era].period,
        150,
      )
    case 'symbol':
      if (s.symbols.includes(era) || !eras[era]) return s
      return log(
        { ...s, symbols: unique(s.symbols, era) },
        'Sceau découvert · ' + eras[era].symbol,
        50,
      )
    case 'secret':
      return s.secret || s.symbols.length !== 4
        ? s
        : log({ ...s, secret: true }, 'Passage secret · Au-delà du temps', 150)
    case 'bonus':
      return s.bonus
        ? s
        : log({ ...s, bonus: true }, 'Enquête annexe · Le Dernier Témoin', 100)
    case 'end':
      return s.ended || s.restored.length !== 16 || s.anomalies.length !== 4
        ? s
        : log({ ...s, ended: true }, 'La mémoire du musée est restaurée.', 1000)
    default:
      return s
  }
}
