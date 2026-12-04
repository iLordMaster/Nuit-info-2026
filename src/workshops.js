import { exhibits } from './data.js'

// Local coordinates are measured sideways from the wing axis, then out from the rotunda.
const floor = [-3.4, 14.8, 0.08],
  socket = [1.8, 18.2, 0.92]
function recovery(part, name, fit, place = floor) {
  return [
    { kind: part, at: place, label: 'Ramasser ' + name, pickup: true },
    { kind: 'dock', at: socket, label: fit, fits: part },
  ]
}
function wiring(name) {
  return [
    {
      kind: 'cable',
      at: floor,
      label: 'Ramasser le câble au sol',
      pickup: true,
    },
    {
      kind: 'plug',
      at: [-3.1, 18.4, 0.92],
      label: 'Brancher la première prise',
    },
    { kind: 'plug', at: [2.7, 19, 0.92], label: 'Relier ' + name },
  ]
}
function align(part, first, second) {
  return [
    { kind: part, at: [-2.7, 16, 0.92], label: first, align: true },
    { kind: part, at: [2.6, 19, 0.92], label: second, align: true },
  ]
}
function sequence(parts, labels) {
  return parts.map((kind, i) => ({
    kind,
    at: [
      [-3.8, 15.2, 0.92],
      [0, 16.8, 0.92],
      [3.6, 19.2, 0.92],
    ][i],
    label: labels[i],
  }))
}
export const workshops = [
  recovery(
    'camera',
    'la caméra de Kepler',
    'Fixer la caméra sur le support optique',
  ),
  sequence(
    ['sample', 'scope', 'lever'],
    [
      'Placer la lame sous le microscope',
      'Éclairer l’échantillon',
      'Enregistrer l’observation',
    ],
  ),
  wiring('le registre au réseau'),
  recovery(
    'battery',
    'la batterie',
    'Insérer la batterie dans le téléphone',
    [3.9, 14.6, 0.08],
  ),
  sequence(
    ['lever', 'chip', 'lever'],
    [
      'Activer la couche d’entrée',
      'Alimenter le processeur',
      'Activer la sortie du réseau',
    ],
  ),
  align(
    'wheel',
    'Synchroniser le premier aimant',
    'Synchroniser le second aimant',
  ),
  recovery(
    'vial',
    'la capsule de démonstration',
    'Ranger la capsule dans le présentoir réfrigéré',
  ),
  align('dish', 'Aligner l’antenne ouest', 'Aligner l’antenne est'),
  recovery(
    'chip',
    'le module audio',
    'Enclencher le module dans le traducteur',
  ),
  wiring('le tram au réseau'),
  sequence(
    ['sample', 'scope', 'lever'],
    ['Installer la diapositive', 'Allumer le lecteur', 'Activer le projecteur'],
  ),
  recovery(
    'tank',
    'la bouteille d’air',
    'Verrouiller la bouteille sur le sas',
    [3.8, 15, 0.08],
  ),
  align(
    'wheel',
    'Caler la première roue du coffre',
    'Caler la seconde roue du coffre',
  ),
  wiring('le casque au simulateur'),
  recovery('servo', 'le servomoteur', 'Monter le servomoteur sur le bras'),
  sequence(
    ['lever', 'wheel', 'chip'],
    [
      'Ouvrir le circuit de refroidissement',
      'Engager la pompe',
      'Alimenter le calculateur',
    ],
  ),
]
export const reach = 2.45
export function pointOf(id, step) {
  const [side, distance, y] = workshops[id][step].at
  const [fx, fz] = [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ][id % 4]
  return { x: fx * distance - fz * side, z: fz * distance + fx * side, y }
}
export function stageOf(state, id) {
  return state.restored.includes(id)
    ? workshops[id].length
    : state.taskSteps?.[id] || 0
}
export function applyWorkshop(state, actor, action, position, assignments) {
  const { id, step } = action
  if (
    !state.started ||
    state.ended ||
    !Number.isInteger(id) ||
    !workshops[id] ||
    actor.era !== Math.floor(id / 4) ||
    actor.room !== id ||
    (assignments && assignments[actor.deviceId]?.era !== actor.era) ||
    !Number.isInteger(step) ||
    step !== stageOf(state, id) ||
    !workshops[id][step] ||
    !position ||
    !Number.isFinite(position.x) ||
    !Number.isFinite(position.z)
  )
    return state
  const target = pointOf(id, step)
  if (
    Math.hypot(target.x - position.x, target.z - position.z) > reach ||
    (workshops[id][step].align &&
      !(Number.isFinite(action.offset) && Math.abs(action.offset) <= 0.42))
  )
    return state
  const taskSteps = { ...state.taskSteps, [id]: step + 1 }
  if (step + 1 < workshops[id].length) return { ...state, taskSteps }
  const restored = [...state.restored, id]
  const required = assignments
    ? Object.values(assignments).map((p) => p.era)
    : [actor.era]
  return {
    ...state,
    taskSteps,
    restored,
    ended: required.every((e) =>
      [0, 1, 2, 3].every((i) => restored.includes(4 * e + i)),
    ),
    log: [...state.log, 'Atelier terminé · ' + exhibits[id].name],
  }
}
