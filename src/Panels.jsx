import {
  Lesson,
  Discoveries,
  Progress,
  Reunion,
  Projection,
} from './Discovery.jsx'
import React, { lazy, Suspense, useEffect, useState } from 'react'
import licences from '../chronos/licences.txt?raw'
import { art, eraArt } from './visuals.js'
import {
  Button,
  Dialog,
  Icon,
  Keeper,
  Row,
  Title,
  useMuseum,
} from './museum.jsx'
import { eras, exhibits } from './data.js'
import { EraCard, eraIcons } from './Home.jsx'
import { Lobby } from './coop/Lobby.jsx'
const Bonus = lazy(() => import('./Bonus.jsx'))
const gamePanels = {
  curatorArchive: lazy(() => import('./CuratorArchive.jsx')),
  lesson: Lesson,
  discoveries: Discoveries,
  teamProgress: Progress,
  reunion: Reunion,
  lobby: Lobby,
  bonus: Bonus,
}
function Awakening() {
  const { start, preferred } = useMuseum()
  return (
    <>
      <Title>Le signal du musée</Title>
      <Projection />
      <Button kind="primary" onClick={() => start(preferred)}>
        Commencer le jeu
      </Button>
    </>
  )
}
function Guide() {
  const { open, state, preferred } = useMuseum()
  return (
    <>
      <Title>Comment jouer</Title>
      <p>
        Dans le salon, le Conservateur accueille votre équipe. L’hôte lance la
        partie. Chaque visiteur rejoint une époque différente.
      </p>
      <p>
        Marchez vers le repère doré de votre aile. À portée de main, visez la pièce et cliquez, touchez-la ou appuyez sur E. Un câble se ramasse au sol, puis se branche aux deux prises. Pour un réglage, attendez que l’aiguille entre dans le secteur vert. Le plan indique les étapes et les ateliers terminés.
      </p>
      <p>
        Quand tout le monde a découvert ses quatre objets, le groupe se retrouve
        au pavillon.
      </p>
      <Button icon="circleplay" onClick={() => open('openingFilm', {
        era: state.started ? state.era : preferred, replay: true,
      })}>
        Voir l’introduction
      </Button>
    </>
  )
}
function Settings() {
  const { prefs, setPref, open, state: s, team } = useMuseum()
  function toggle(key, title, detail, checked, change) {
    return (
      <label className="setting">
        <span>
          <strong>{title}</strong>
          <small>{detail}</small>
        </span>
        <input
          type="checkbox"
          disabled={key === 'easy' && !!team}
          checked={checked}
          onChange={change || ((e) => setPref(key, e.target.checked))}
        />
        <i aria-hidden="true" />
      </label>
    )
  }
  return (
    <>
      <Title>Paramètres</Title>
      {toggle(
        'sound',
        'Ambiance sonore',
        'Résonances du hall, sons des objets et du portail.',
        prefs.sound,
      )}
      {toggle(
        'voice',
        'Voix du Conservateur',
        'Lecture des annonces avec une voix française disponible sur l’appareil.',
        prefs.voice,
      )}
      {toggle(
        'motion',
        'Animations réduites',
        'Atténuer les mouvements décoratifs et les transitions.',
        prefs.motion === 'reduit',
        (e) => setPref('motion', e.target.checked ? 'reduit' : 'normal'),
      )}
      {s.started && !team && (
        <div className="actions">
          <Button icon="undo" onClick={() => open('reset')}>
            Nouvelle partie
          </Button>
        </div>
      )}
    </>
  )
}
function Archives({ travel = false }) {
  const { open, travelTo } = useMuseum()
  return (
    <>
      <Title>{travel ? 'Portail temporel' : 'Archives du musée'}</Title>
      <p>
        {travel
          ? 'Choisissez votre destination. Les objets et les découvertes vous attendent à chaque retour.'
          : 'Quatre époques composent la collection du Musée de l’Humanité.'}
      </p>
      <div className="choice-eras">
        {eras.map((e, i) => (
          <EraCard
            key={i}
            i={i}
            onClick={() => (travel ? travelTo(i) : open('era', { era: i }))}
          />
        ))}
      </div>
      {!travel && (
        <Row
          icon="search"
          title="Le Dernier Témoin"
          detail="Enquête annexe · une photographie, deux provenances"
          onClick={() => open('bonus')}
        />
      )}
    </>
  )
}
function Era({ era: i }) {
  const { start, team, state: s } = useMuseum(),
    e = eras[i]
  return (
    <>
      <div
        className="dossier-art"
        style={{ backgroundImage: 'url(' + eraArt(i) + ')' }}
      >
        <span>{e.period}</span>
      </div>
      <Title>{e.name}</Title>
      <p>{e.intro}</p>
      <h3>Les quatre expositions</h3>
      <ul className="plain-list">
        {exhibits.slice(4 * i, 4 * i + 4).map((ex, k) => (
          <li key={ex.name}>
            <Icon
              name={s.restored.includes(4 * i + k) ? 'check' : eraIcons[i]}
              size={16}
            />
            {ex.name}
          </li>
        ))}
      </ul>
      {!team && (
        <Button kind="primary" arrow onClick={() => start(i)}>
          {s.started
            ? 'Voyager vers cette époque'
            : 'Commencer dans cette époque'}
        </Button>
      )}
    </>
  )
}
export default function Panels({ panel }) {
  const { state: s, team, open, back, close, home, start, reset } = useMuseum()
  const P = gamePanels[panel.type]
  let content
  if (P) content = <P {...panel} />
  else
    switch (panel.type) {
      case 'guide':
        content = <Guide />
        break
      case 'settings':
        content = <Settings />
        break
      case 'era':
        content = <Era {...panel} />
        break
      case 'archives':
      case 'travel':
        content = <Archives travel={panel.type === 'travel'} />
        break
      case 'credits':
        content = (
          <>
            <Title>Crédits</Title>
            <p>
              CHRONOS — Le Musée de l’Humanité. Une aventure solo et coopérative
              développée pour la Nuit de l’Info.
            </p>
            <h3>Réalisation</h3>
            <p>
              Interface et jeu en React, compilation Vite, exploration 3D avec
              Three.js. Illustrations de fiction créées pour CHRONOS par
              génération d’images. Ambiances et sons synthétisés dans le
              navigateur.
            </p>
            <h3>Collection et typographie</h3>
            <p>
              Barlow, Zalando Sans Expanded et icônes Lucide. Photographie
              d’empreinte lunaire de l’enquête annexe : NASA / Buzz Aldrin. Les
              sources documentaires se trouvent sur les fiches des expositions.
            </p>
            <p className="fine">
              Les événements postérieurs à 2026 appartiennent à l’univers fictif
              du musée.
            </p>
            <details className="clue">
              <summary>Licences des ressources</summary>
              <pre className="licences">{licences}</pre>
            </details>
          </>
        )
        break
      case 'artifact':
        content = (
          <>
            <div
              className="artifact-photo"
              style={{ backgroundImage: 'url(' + art('hall') + ')' }}
            />
            <Title>Le noyau temporel</Title>
            <p>
              Les anneaux tournent sans se toucher. Sous le socle, une date
              change chaque fois que vous détournez le regard.
            </p>
            <div className="progress-strip">
              <span>Origine inconnue</span>
              <b>État instable</b>
            </div>
            <Button kind="primary" icon="play" onClick={() => start()}>
              {s.started ? 'Reprendre la visite' : 'Entrer dans le hall'}
            </Button>
          </>
        )
        break
      case 'intro':
        content = <Awakening />
        break
      case 'pause':
        content = (
          <>
            <Title>{team ? 'Menu de visite' : 'Visite en pause'}</Title>
            <p>
              {team
                ? 'Votre équipe poursuit l’expédition.'
                : 'La chronologie vous attend.'}
            </p>
            <Row icon="play" title="Reprendre la visite" onClick={close} />
            <Row
              icon="settings"
              title="Paramètres"
              onClick={() => open('settings')}
            />
            <Row
              icon="book"
              title="Guide de jeu"
              onClick={() => open('guide')}
            />
            {s.ended && (
              <Row
                icon="trophy"
                title="Bilan de mission"
                onClick={() => open('reunion')}
              />
            )}
            <Row
              icon={team ? 'radio' : 'undo'}
              title={team ? 'Voir le salon' : 'Retour à l’accueil'}
              detail={
                team
                  ? 'Visiteurs connectés et code d’invitation'
                  : 'Votre progression est conservée'
              }
              onClick={home}
            />
          </>
        )
        break
      case 'reset':
        content = (
          <>
            <Title>Recommencer l’aventure ?</Title>
            <p>
              Vos découvertes en solo sur cet appareil seront effacées. Vos
              préférences seront conservées.
            </p>
            <div className="actions">
              <Button kind="primary" onClick={back}>
                Garder ma partie
              </Button>
              <Button onClick={reset}>Recommencer</Button>
            </div>
          </>
        )
        break
      case 'menu':
        content = (
          <>
            <Title>Menu du musée</Title>
            {[
              ['home', 'Accueil', 'compass'],
              ['archives', 'Archives', 'archive'],
              ['lobby', 'Jouer en équipe', 'radio'],
              ['guide', 'Guide de jeu', 'book'],
              ['settings', 'Paramètres', 'settings'],
              ['credits', 'Crédits', 'info'],
            ].map(([p, t, i]) => (
              <Row
                key={p}
                icon={i}
                title={t}
                onClick={() => (p === 'home' ? home() : open(p))}
              />
            ))}
          </>
        )
        break
      default:
        content = <Guide />
    }
  return (
    <Dialog id={panel.type + '-' + (panel.id ?? panel.era ?? '')}>
      <div
        className="panel-body"
        key={panel.type + '-' + (panel.id ?? panel.era ?? '')}
      >
        <Suspense fallback={<p>Ouverture de la collection…</p>}>
          {content}
        </Suspense>
      </div>
    </Dialog>
  )
}
