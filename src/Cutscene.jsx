import React, { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { Icon, useMuseum } from './museum.jsx'
import { eras } from './data.js'
import { art, eraArt } from './visuals.js'
import { speak, tone } from './audio.js'
import './cutscene.css'

const curator = 'Le Conservateur'
const volunteers = [
  'Je reconnais ce téléphone ! Je vais retrouver sa vitrine et remettre les appareils de cette époque en ordre.',
  'Cette photo du trou noir, je sais où elle va. Confiez-moi les archives du télescope.',
  'La maquette lunaire a perdu sa réserve d’air. Je vais la remettre en place.',
  'Ce circuit vient du calculateur quantique. Je m’occupe du laboratoire.',
]
const framing = ['22% 48%', '38% 42%', '70% 46%', '88% 44%']

function opening(crew, era) {
  return [
    {
      image: art('cutscene-briefing'), speaker: curator, focus: '42% 42%',
      line: 'Regardez cette table… Les pièces de quatre époques se sont mélangées. Vous voulez bien m’aider à remettre le musée en ordre ?',
    },
    ...crew.map(({ name, era: assigned }) => ({
      image: art('cutscene-briefing'), speaker: name, focus: framing[assigned], zoom: 1.13,
      line: volunteers[assigned],
    })),
    {
      image: art('cutscene-departure'), speaker: curator, focus: '64% 43%', cue: 'travel', routes: crew,
      line: 'Je vous ouvre le portail. Chacun de ces passages mène à une époque différente. Prenez vos pièces. On se retrouve ici !',
    },
    {
      image: eraArt(era), speaker: eras[era].period, focus: '50% 45%',
      line: 'Le cercle de cuivre se referme derrière vous. Vous êtes dans l’aile « ' + eras[era].name + ' ».',
    },
  ]
}

function reunion(crew) {
  return [
    {
      image: art('hall'), speaker: curator, focus: '78% 42%', cue: 'find',
      line: 'Vous voilà ! J’ai laissé la dernière vitrine ouverte. Venez, il reste une pièce à poser ensemble.',
    },
    {
      image: art('cutscene-reunion'), speaker: crew[0].name, focus: '54% 68%', zoom: 1.14,
      line: 'Je tiens la bague. À vous de la remettre sur son axe… Voilà. Elle tourne !',
    },
    {
      image: art('cutscene-reunion'), speaker: curator, focus: '42% 34%', zoom: 1.18,
      line: 'J’ai longtemps cherché le chef-d’œuvre de l’humanité parmi ces objets. Mais qui aurait construit un télescope sans les verriers qui l’ont précédé ?',
    },
    {
      image: art('cutscene-reunion'), speaker: curator, focus: '50% 47%',
      line: 'La plus grande réussite de l’humanité, c’est d’avoir su collaborer tout au long de son histoire. Merci à vous tous de lui avoir rendu sa place ici.',
    },
  ]
}

export default function Cutscene({ ending, replay, era, onFinish }) {
  const { team, prefs } = useMuseum()
  const [shots] = useState(() => {
    const companions = ['Alma', 'Sam', 'Nour']
    const crew = team?.assignments
      ? Object.values(team.assignments)
      : eras.map((_, i) => ({ era: i, name: i === era ? 'Vous' : companions.shift() }))
    return ending ? reunion(crew) : opening(crew, era)
  })
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hidden, setHidden] = useState(document.hidden)
  const dialog = useRef(null)
  const remaining = useRef(0)
  const finished = useRef(false)
  const shot = shots[index]
  const title = ending ? 'Les retrouvailles' : 'L’appel du Conservateur'
  const last = index === shots.length - 1
  let nextLabel = 'Suite'
  if (last) {
    nextLabel = ending ? 'Retrouver le groupe' : 'Entrer dans mon époque'
    if (replay) nextLabel = 'Retour au guide'
  }

  function finish() {
    if (finished.current) return
    finished.current = true
    onFinish()
  }
  function advance() {
    if (last) finish()
    else setIndex(index + 1)
  }
  const autoAdvance = useEffectEvent(advance)

  useLayoutEffect(() => {
    const modal = dialog.current
    modal.showModal()
    modal.querySelector('h2').focus({ preventScroll: true })
    return () => modal.close()
  }, [])
  useEffect(() => {
    const update = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  useEffect(() => {
    remaining.current = 1200 + Math.max(3000, shot.line.split(/\s+/).length * 475)
    if (prefs.sound && shot.cue) tone(shot.cue)
  }, [shot, prefs.sound])
  useEffect(() => {
    if (paused || hidden) return
    const start = performance.now()
    const timer = setTimeout(autoAdvance, remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (performance.now() - start))
    }
  }, [shot, paused, hidden])
  useEffect(() => {
    if (paused || hidden || !prefs.sound || !prefs.voice || shot.speaker !== curator) return
    speak(shot.line)
    return () => window.speechSynthesis?.cancel()
  }, [shot, paused, hidden, prefs.sound, prefs.voice])

  return (
    <dialog className="cinema" ref={dialog} aria-labelledby="cinema-title"
      onCancel={(e) => { e.preventDefault(); finish() }}>
      <div className="cinema-stage" data-paused={paused || hidden}>
        {[...new Set(shots.map((s) => s.image))].map((src) => (
          <img key={src} src={src} alt="" className={src === shot.image ? 'on-air' : ''}
            style={{ '--film-focus': shot.focus, '--film-zoom': shot.zoom || 1.025 }} />
        ))}
      </div>
      <header className="cinema-bar">
        <h2 id="cinema-title" tabIndex="-1">{title}</h2>
        <button type="button" onClick={finish}>Passer la cinématique <Icon name="chevron" /></button>
      </header>
      <div className="cinema-dialogue">
        {shot.routes && (
          <ul className="cinema-routes" aria-label="Destinations du portail">
            {shot.routes.map(({ name, era: destination }) => (
              <li key={destination} style={{ borderColor: eras[destination].color }}>
                <strong>{name}</strong> {eras[destination].period}
              </li>
            ))}
          </ul>
        )}
        <div className="cinema-caption" aria-live="polite" aria-atomic="true">
          <strong>{shot.speaker}</strong>
          <p>{shot.line}</p>
        </div>
        <div className="cinema-controls">
          <button type="button" aria-label={paused ? 'Reprendre la cinématique' : 'Mettre la cinématique en pause'}
            onClick={() => setPaused(!paused)}>
            <Icon name={paused ? 'play' : 'pause'} />
          </button>
          <div className="cinema-progress" aria-hidden="true">
            {shots.map((_, i) => <i key={i} className={i <= index ? 'seen' : ''} />)}
          </div>
          <button type="button" onClick={advance}>
            {nextLabel}
            <Icon name="arrow" />
          </button>
        </div>
      </div>
    </dialog>
  )
}
