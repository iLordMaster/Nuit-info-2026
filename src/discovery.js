import { exhibits } from './data.js'

// Each museum label contains the evidence for both of its questions.
const labels = [
  [
    'En mars 2009, la NASA lance Kepler pour chercher des planètes. Lorsqu’une planète passe devant son étoile, la lumière de celle-ci baisse légèrement.',
    'Kepler a-t-il été lancé en 2009 ?',
    true,
  ],
  [
    'En 2011, les États-Unis autorisent l’ipilimumab pour traiter certains mélanomes avancés. Les résultats concernent les patients étudiés.',
    'Cette autorisation concerne-t-elle tous les cancers ?',
    false,
  ],
  [
    'Le livre blanc du Bitcoin paraît en 2008. Le réseau démarre en 2009. Dans son registre, chaque bloc désigne le précédent.',
    'Quels éléments décrit la fiche ?',
    ['Un livre blanc', 'Un registre de blocs', 'Un satellite'],
    [0, 1],
  ],
  [
    'Apple présente le premier iPhone en janvier 2007. Il est mis en vente aux États-Unis le 29 juin de la même année.',
    'La présentation a-t-elle eu lieu avant la mise en vente ?',
    true,
  ],
  [
    'Un réseau de neurones fait passer un signal de la couche d’entrée vers une couche de sortie. En 2022, ChatGPT ouvre au public, des décennies après les premiers travaux sur l’intelligence artificielle.',
    'L’intelligence artificielle est-elle née en 2022 ?',
    false,
  ],
  [
    'En décembre 2022, au NIF, une cible de fusion libère plus d’énergie que le laser ne lui en apporte. Cette mesure concerne la cible. Toute l’installation consomme davantage d’énergie.',
    'Quels éléments participent à cette expérience ?',
    ['Une éolienne', 'Un laser', 'Une cible de fusion'],
    [1, 2],
  ],
  [
    'En 2023, des chercheurs publient les résultats d’un essai précoce de vaccin personnalisé contre le cancer du pancréas. Cette étude porte sur un groupe précis de patients.',
    'Le vaccin étudié est-il personnalisé ?',
    true,
  ],
  [
    'En avril 2019, les équipes de l’Event Horizon Telescope dévoilent l’image de l’ombre du trou noir de la galaxie M87. Elles ont combiné les données de plusieurs radiotélescopes.',
    'Un seul télescope a-t-il fourni toutes les données ?',
    false,
  ],
  [
    'Dans le musée imaginaire de 2031, des écouteurs détectent la parole, traduisent le message dans une autre langue et le restituent à la personne qui écoute.',
    'Que font ces écouteurs ?',
    ['Détecter la parole', 'Mesurer le vent', 'Traduire le message'],
    [0, 2],
  ],
  [
    'Dans cette ville miniature, le réseau électrique alimente le tram et les maisons. Pour évaluer son impact, il faut aussi connaître l’origine de l’électricité.',
    'Le réseau alimente-t-il le tram ?',
    true,
  ],
  [
    'Le musée imagine Aurore, un programme de recherche de 2034 sur des traitements ciblés. Cette fiction s’inspire de recherches réelles de 2011 et 2023.',
    'Aurore est-il présenté comme un programme historique de 2011 ?',
    false,
  ],
  [
    'Dans le scénario de 2035, une base permanente se dresse sur la Lune. Un rover transporte une cartouche de navigation entre les cratères et le sas de réception.',
    'Que rencontre le rover sur son trajet ?',
    ['Des cratères', 'Un océan', 'Un sas'],
    [0, 2],
  ],
  [
    'Cette serrure illustre la décomposition de 35 en deux facteurs premiers, 5 et 7. En cryptographie, la résistance d’une protection dépend de la méthode utilisée.',
    '5 et 7 sont-ils les facteurs premiers de 35 ?',
    true,
  ],
  [
    'Un capteur de mouvement suit les gestes du visiteur. Son double numérique les reproduit dans un labyrinthe virtuel, où un fanion indique la sortie.',
    'Que trouve-t-on dans cette installation ?',
    ['Un capteur de mouvement', 'Un double numérique', 'Un rover lunaire'],
    [0, 1],
  ],
  [
    'Une interface fictive capte un signal, le décode puis le transforme en commande pour un bras d’assistance. Le bras peut ainsi effectuer un mouvement.',
    'Le dispositif sert-il à commander un bras ?',
    true,
  ],
  [
    'La maquette d’un ordinateur quantique montre des câbles et des composants refroidis. Cette forme de calcul présente un avantage pour certains problèmes seulement.',
    'Tout calcul devient-il instantané ?',
    false,
  ],
]

export function exhibitLesson(id) {
  const [description, prompt, options, correct] = labels[id]
  const e = exhibits[id]
  return {
    description,
    questions: [
      { prompt: e.question, options: e.answers, correct: [e.correct] },
      Array.isArray(options)
        ? { prompt, options, correct, multiple: true }
        : { prompt, options: ['Oui', 'Non'], correct: [options ? 0 : 1] },
    ],
  }
}

export function correctResponses(id, answers) {
  if (
    !Number.isInteger(id) ||
    !exhibits[id] ||
    !Array.isArray(answers) ||
    answers.length !== 2
  )
    return false
  return exhibitLesson(id).questions.every(({ correct }, n) => {
    const answer = answers[n]
    return (
      Array.isArray(answer) &&
      answer.length === correct.length &&
      correct.every((i) => answer.includes(i))
    )
  })
}

export function assignEras(players) {
  const pool = [0, 1, 2, 3]
  return Object.fromEntries(
    players.map((player) => {
      const index = Math.floor(Math.random() * pool.length)
      return [
        player.deviceId,
        { name: player.name, era: pool.splice(index, 1)[0] },
      ]
    }),
  )
}

export function submitLesson(state, actor, action, assignments) {
  const id = action.id
  const era = assignments ? assignments[actor.deviceId]?.era : actor.era
  if (
    state.ended ||
    era !== Math.floor(id / 4) ||
    actor.era !== era ||
    state.restored.includes(id) ||
    !correctResponses(id, action.answers)
  )
    return state
  const restored = [...state.restored, id]
  const required = assignments
    ? Object.values(assignments).map((a) => a.era)
    : [era]
  const ended = required.every((e) =>
    [0, 1, 2, 3].every((i) => restored.includes(e * 4 + i)),
  )
  return {
    ...state,
    restored,
    ended,
    log: [...state.log, 'Découverte · ' + exhibits[id].name],
  }
}
