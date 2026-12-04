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
import {
  Hall,
  Plan,
  Exhibit,
  Document,
  Reserve,
  Missing,
  Inventory,
  Send,
  Anomaly,
  Journal,
  Restored,
  Secret,
  Finale,
} from './Exhibitions.jsx'
import { Bench, LabelPuzzle } from './Puzzles.jsx'
import { Lobby } from './coop/Lobby.jsx'
const Bonus = lazy(() => import('./Bonus.jsx'))
const gamePanels = {
  lobby: Lobby,
  hall: Hall,
  map: Plan,
  exhibit: Exhibit,
  document: Document,
  reserve: Reserve,
  missing: Missing,
  inventory: Inventory,
  send: Send,
  anomaly: Anomaly,
  journal: Journal,
  restored: Restored,
  secret: Secret,
  finale: Finale,
  results: () => <Finale results />,
  bench: Bench,
  label: LabelPuzzle,
  bonus: Bonus,
}
function Awakening() {
  const { preferred, travelTo, prefs, beep } = useMuseum(),
    [phase, set] = useState(prefs.motion === 'reduit' ? 2 : 0)
  useEffect(() => {
    beep('travel')
    if (prefs.motion === 'reduit') return
    const timers = [
      setTimeout(() => set(1), 850),
      setTimeout(() => set(2), 1950),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])
  return (
    <>
      <div
        className={'awakening stage-' + phase}
        style={{ '--hall': 'url(' + art('hall') + ')' }}
      >
        <i />
        <i />
        <div className="fracture-slits" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <b
              key={i}
              style={{
                backgroundImage: 'url(' + eraArt(i) + ')',
                animationDelay: i * 0.12 + 's',
              }}
            />
          ))}
        </div>
        <span className="pulse-ring" />
        <small aria-live="polite">
          {
            [
              'Contact avec le noyau',
              'Rupture de la chronologie',
              'Liaison avec le Conservateur',
            ][phase]
          }
        </small>
      </div>
      <Title>La fracture temporelle</Title>
      <Keeper>
        Je suis le Conservateur. Derrière moi flotte notre premier prototype
        d’aérocar. Regardez ses propulseurs : leur lumière remonte le temps. Le
        noyau vient de disperser quarante années d’archives. Les portes des
        quatre époques répondent encore. Entrez, retrouvez les pièces égarées et
        rendez à chaque découverte sa place dans l’histoire.
      </Keeper>
      <Button kind="primary" arrow onClick={() => travelTo(preferred)}>
        Commencer la mission
      </Button>
    </>
  )
}
function Guide() {
  return (
    <>
      <Title>Comment jouer</Title>
      <p className="lead">
        Les archives ont perdu leur ordre. Chaque salle contient les pièces
        nécessaires pour reconstruire une part de l’histoire.
      </p>
      <div className="guide-list">
        {[
          [
            'compass',
            'Explorer',
            'Marchez avec ZQSD, WASD ou les flèches. Sur téléphone, utilisez les flèches tactiles et glissez pour regarder. Le plan donne aussi accès à chaque salle.',
          ],
          [
            'scan',
            'Enquêter',
            'Examinez la vitrine, ouvrez les tiroirs et lisez les documents. Testez le mécanisme et corrigez le cartel à partir des indices.',
          ],
          [
            'orbit',
            'Relier les époques',
            'Les objets déplacés voyagent par le Conservateur. Choisissez leur destination, récupérez-les au terminal d’arrivée et installez-les dans la bonne salle.',
          ],
          [
            'radio',
            'Jouer en équipe',
            'L’hôte crée un salon puis partage le lien ou le code. Chaque visiteur peut explorer une autre salle. Les documents, les objets et le score sont communs. La campagne est sauvegardée chez l’hôte.',
          ],
          [
            'shield',
            'Restaurer',
            'Restaurez les quatre vitrines et signalez l’archive falsifiée de chaque époque. Le journal conserve vos découvertes.',
          ],
        ].map(([i, t, p]) => (
          <div key={t}>
            <Icon name={i} />
            <section>
              <h3>{t}</h3>
              <p>{p}</p>
            </section>
          </div>
        ))}
      </div>
      <p className="fine">
        La touche E examine la salle. Échap ferme une fenêtre ou ouvre le menu
        de visite. En solo, ce menu suspend le chronomètre.
      </p>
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
      {toggle(
        'easy',
        'Mode découverte',
        team
          ? 'L’hôte choisit ce réglage avant de créer le salon.'
          : 'Explorer sans pénalité de points pour les erreurs ou les indices.',
        prefs.easy,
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
  const { start, state: s } = useMuseum(),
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
      <Button kind="primary" arrow onClick={() => start(i)}>
        {s.started
          ? 'Voyager vers cette époque'
          : 'Commencer dans cette époque'}
      </Button>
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
                onClick={() => open('results')}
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
              Votre progression, votre inventaire et votre score sur cet
              appareil seront effacés. Vos préférences seront conservées.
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
