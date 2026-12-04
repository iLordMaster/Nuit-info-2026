import { workshops, stageOf } from './workshops.js'
import React from 'react'
import { Button, Icon, Title, useMuseum } from './museum.jsx'
import { eras, exhibits, directions } from './data.js'
import { exhibitLesson } from './discovery.js'
import { eraArt, exhibitArt } from './visuals.js'
import { exhibitArchives } from './timeVaultCatalog.js'

export function Projection() {
  return (
    <section className="projection">
      <div className="beam" aria-hidden="true">
        <i />
        <b />
      </div>
      <div>
        <small>TRANSMISSION EN DIRECT · 2046</small>
        <h3>Le Conservateur · IA du musée</h3>
        <p>
          « Ma projection vacille… Vous allez être séparés dans le temps. Chacun
          trouvera quatre objets. Retrouvez les pièces et remettez chaque
          installation en marche. Vos découvertes me permettront de vous réunir.
          »
        </p>
      </div>
    </section>
  )
}

export function Lesson({ id }) {
  const { state, open, close } = useMuseum()
  const done = state.restored.includes(id)
  return (
    <>
      <div
        className="lesson-art"
        style={{ backgroundImage: 'url(' + exhibitArt(id) + ')' }}
      />
      <Title>{exhibits[id].name}</Title>
      <p>{exhibitLesson(id).description}</p>
      {state.started && !state.ended && state.room === id && exhibits[id].guideName && (
        <Button
          icon="book"
          aria-haspopup="dialog"
          onClick={() => open('futureGuide', { id })}
        >
          Le Guide du futur
        </Button>
      )}
      <strong>
        {done ? '✓ Atelier terminé' : workshops[id][stageOf(state, id)].label}
      </strong>
      {done && exhibitArchives[id] && (
        <aside className="archive-invite">
          <p>{exhibitArchives[id][1]}</p>
          <Button
            onClick={() =>
              open('curatorArchive', { archiveKey: exhibitArchives[id][0] })
            }
          >
            Info ou intox ?
          </Button>
        </aside>
      )}
      <Button onClick={close}>Reprendre l’exploration</Button>
    </>
  )
}

export function Discoveries() {
  const { state, close } = useMuseum()
  return (
    <>
      <Title>{eras[state.era].name}</Title>
      <p>Repérez votre aile puis rejoignez les pièces à pied.</p>
      <ul className="mission-list">
        {workshops.slice(state.era * 4, state.era * 4 + 4).map((steps, i) => {
          const id = state.era * 4 + i,
            n = stageOf(state, id),
            done = n === steps.length
          return (
            <li key={id} className={done ? 'done' : ''}>
              <img src={exhibitArt(id)} alt="" />
              <div>
                <small>Aile {directions[i]}</small>
                <strong>{exhibits[id].name}</strong>
                <span>{done ? '✓ Atelier terminé' : steps[n].label}</span>
                <progress
                  max={steps.length}
                  value={n}
                  aria-label={'Progression · ' + exhibits[id].name}
                />
              </div>
            </li>
          )
        })}
      </ul>
      <Button onClick={close}>Retour à la galerie</Button>
      <Progress />
    </>
  )
}

export function Progress() {
  const { state, team, open } = useMuseum()
  const waiting =
    team &&
    !state.ended &&
    state.restored.filter((i) => Math.floor(i / 4) === state.era).length === 4
  const members = Object.entries(
    team?.assignments || { solo: { name: 'Vous', era: state.era } },
  )
  return (
    <section className="expedition-progress">
      <h3>Le chemin des retrouvailles</h3>
      {members.map(([id, p]) => {
        const count = state.restored.filter(
          (i) => Math.floor(i / 4) === p.era,
        ).length
        return (
          <div key={id}>
            <strong>{p.name}</strong> · {eras[p.era].name}
            <progress
              value={count}
              max="4"
              aria-label={'Objets découverts par ' + p.name}
            />
            <small>{count}/4 objets</small>
          </div>
        )
      })}
      <p>
        {state.restored.filter((i) => Math.floor(i / 4) === state.era)
          .length === 4 && !state.ended
          ? 'Votre époque est complète. Vous retrouverez le groupe dès que chacun aura terminé.'
          : 'Chaque atelier terminé vous rapproche du pavillon.'}
      </p>
      {waiting && (
        <Button
          icon="archive"
          onClick={() =>
            open('curatorArchive', {
              archiveKey: ['sante', 'fusion', 'facade', 'essai'][state.era],
            })
          }
        >
          Examiner une archive en attendant
        </Button>
      )}
    </section>
  )
}

export function Reunion() {
  const { team, state, close } = useMuseum()
  return (
    <>
      <div
        className="lesson-art reunion-art"
        style={{ backgroundImage: 'url(' + eraArt(3) + ')' }}
      />
      <small>PAVILLON DES INVENTIONS · 2046</small>
      <Title>De nouveau ensemble</Title>
      <p>
        Le faisceau se stabilise.{' '}
        {team
          ? Object.values(team.assignments || {})
              .map((p) => p.name)
              .join(', ') + '… Tout le monde est de retour au musée.'
          : 'Vous retrouvez le Conservateur au musée.'}
      </p>
      <blockquote>
        « Je cherchais la plus grande réalisation de l’humanité dans mes
        vitrines. Peut-être est-ce tout simplement le fait de construire le
        savoir ensemble. »
      </blockquote>
      <details className="clue">
        <summary>Vos {state.restored.length} ateliers terminés</summary>
        <ul>
          {[...state.restored]
            .sort((a, b) => a - b)
            .map((id) => (
              <li key={id}>✓ {exhibits[id].name}</li>
            ))}
        </ul>
      </details>
      <Button kind="primary" onClick={close}>
        Se retrouver dans le pavillon
      </Button>
    </>
  )
}
