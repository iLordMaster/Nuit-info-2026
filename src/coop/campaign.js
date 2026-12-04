import { exhibits, eras, relics, getEra } from '../data.js'
import { fresh, gameReducer, restoreSave } from '../progress.js'

export const COOP_SAVE = 'chronos.musee.cooperation.v1'
export const entry = () => ({ era: 0, room: -1 })
export function checkpoint() {
  try {
    const saved = restoreSave(localStorage.getItem(COOP_SAVE))
    return saved.started ? saved : null
  } catch {
    return null
  }
}
export function validPlace(era, room) {
  return (
    Number.isInteger(era) &&
    !!eras[era] &&
    Number.isInteger(room) &&
    (room === -1 || (!!exhibits[room] && getEra(room) === era))
  )
}
export function advance(shared, actor, action, easy) {
  if (
    !shared.started ||
    !actor ||
    !action ||
    typeof action !== 'object' ||
    !validPlace(actor.era, actor.room)
  )
    return shared
  const { type, id, era } = action
  switch (type) {
    case 'note':
    case 'hint':
    case 'repair':
    case 'label':
    case 'restore':
      if (!Number.isInteger(id) || !exhibits[id] || actor.room !== id)
        return shared
      break
    case 'anomaly':
    case 'symbol':
      if (era !== actor.era) return shared
      if (type === 'symbol' && actor.room !== [0, 7, 11, 15][era]) return shared
      break
    case 'find':
    case 'send':
    case 'receive':
    case 'install':
      if (!relics.some((a) => a.id === id)) return shared
      break
    case 'bonus':
    case 'secret':
    case 'error':
      break
    default:
      return shared
  }
  const personal = { ...shared, era: actor.era, room: actor.room }
  const result = gameReducer(personal, { type, id, era, easy })
  if (result === personal) return shared
  const next = { ...result, ...entry() }
  return next.restored.length === 16 &&
    next.anomalies.length === 4 &&
    !next.ended
    ? gameReducer(next, { type: 'end' })
    : next
}
export const newCampaign = () => gameReducer(fresh(), { type: 'begin', era: 0 })
