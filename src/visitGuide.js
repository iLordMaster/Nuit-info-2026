import { directions, exhibits } from './data.js'

export function nextExhibit({ era, room, restored }) {
  const first = era * 4
  const remaining = [first, first + 1, first + 2, first + 3].filter(id => !restored.includes(id))
  return remaining.includes(room) ? room : remaining[0] ?? null
}

export function visitGuide(state) {
  if (state.ended) return { text: 'Votre expédition est terminée. Retrouvez le Conservateur au pavillon.', label: 'Revoir les retrouvailles', panel: 'reunion' }
  if (!state.started) return { text: 'Rejoignez la projection près de l’aérocar pour recevoir votre mission.', label: 'Rencontrer le Conservateur', panel: 'intro' }
  const id = nextExhibit(state)
  if (id === null) return { text: 'Vos quatre objets sont validés. Suivez ici les découvertes de vos coéquipiers jusqu’aux retrouvailles.', label: 'Suivre mon équipe', panel: 'teamProgress' }
  if (id === state.room) return { text: 'Examinez la vitrine, lisez la fiche, puis répondez aux deux questions.', label: 'Lire la fiche', id, panel: 'lesson' }
  const wing = directions[id % 4].toLowerCase()
  return { text: 'Rejoignez l’aile ' + wing + ' pour découvrir « ' + exhibits[id].name + ' ».', label: 'Aller à la vitrine', id }
}
