import React from 'react'
import { eras } from './data.js'
import { art, eraArt } from './visuals.js'
import { Icon, Button, Mark, useMuseum } from './museum.jsx'
const eraIcons = ['cpu', 'orbit', 'moon', 'aperture']
export function Header() {
  const { home, open, screen, prefs, setPref, beep } = useMuseum()
  const sound = () => {
    setPref('sound', !prefs.sound)
    if (!prefs.sound) beep('find', true)
  }
  return (
    <header className="mast">
      <div className="mast-inner wrap">
        <button className="brand" onClick={home} aria-label="CHRONOS, accueil">
          <Mark />
          CHRONOS
        </button>
        <nav className="mainnav" aria-label="Navigation principale">
          <button className={screen === 'home' ? 'current' : ''} onClick={home}>
            Accueil
          </button>
          <button onClick={() => open('archives')}>Archives</button>
          <button onClick={() => open('guide')}>Guide de jeu</button>
        </nav>
        <div className="utilities">
          <button
            className="round"
            onClick={sound}
            aria-label={prefs.sound ? 'Couper le son' : 'Activer le son'}
            title={prefs.sound ? 'Couper le son' : 'Activer le son'}
            aria-pressed={prefs.sound}
          >
            <Icon name={prefs.sound ? 'volume' : 'mute'} />
          </button>
          <button
            className="round"
            onClick={() => open('settings')}
            aria-label="Paramètres"
          >
            <Icon name="settings" />
          </button>
          <button
            className="round mobile-menu"
            onClick={() => open('menu')}
            aria-label="Ouvrir le menu"
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>
    </header>
  )
}
export function EraCard({ i, onClick }) {
  const e = eras[i]
  return (
    <button
      className="era-card"
      style={{ '--era-color': e.color }}
      onClick={onClick}
      aria-label={e.name + ' · ' + e.period}
    >
      <img src={eraArt(i)} alt="" />
      <span className="era-veil" />
      <span className="era-id">
        <span />
        ÉPOQUE 0{i + 1}
      </span>
      <span className="era-copy">
        <strong>{e.period}</strong>
        <span>{e.name}</span>
      </span>
      <span className="era-link">
        <Icon name="arrow" size={15} />
      </span>
    </button>
  )
}
export function Dust() {
  return (
    <div className="dust" aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 98) + '%',
            top: ((i * 23) % 91) + '%',
            '--delay': -(i % 13) + 's',
            '--speed': 7 + (i % 8) + 's',
            width: (i % 3) + 1 + 'px',
            height: (i % 3) + 1 + 'px',
          }}
        />
      ))}
    </div>
  )
}
export function Home() {
  const { state, open, start, storageOK, team } = useMuseum()
  return (
    <>
      <section className="cover" aria-labelledby="game-title">
        <img
          src={art('hall')}
          alt=""
          fetchPriority="high"
          className="cover-art"
        />
        <div className="cover-shade" />
        <Dust />
        <div className="cover-content wrap">
          <div className="mode">
            <span className="signal" />
            AVENTURE TEMPORELLE
          </div>
          <h1 id="game-title">CHRONOS</h1>
          <p className="subtitle">Le Musée de l’Humanité</p>
          <p className="premise">
            En 2046, le temps s’est fracturé. Explorez quatre époques, résolvez
            leurs énigmes et restaurez la mémoire de l’humanité.
          </p>
          <div className="actions">
            <Button
              kind="primary"
              className="start"
              icon="play"
              arrow
              onClick={() => start()}
            >
              {state.ended
                ? 'Revisiter le musée'
                : state.started
                  ? 'Reprendre'
                  : 'Commencer l’aventure'}
            </Button>
            <Button icon="radio" onClick={() => open('lobby')}>
              {team?.status === 'ready' ? 'Mon salon' : 'Jouer en équipe'}
            </Button>
            <Button icon="book" onClick={() => open('guide')}>
              Comment jouer
            </Button>
          </div>
        </div>
        <button
          className="artifact-label"
          onClick={() => open('artifact')}
          aria-label="Examiner le noyau temporel"
        >
          <span className="locator">
            <i />
          </span>
          <span>
            <small>ARTEFACT 001</small>Noyau temporel
          </span>
        </button>
        <span className="cover-location">
          <Icon name="pin" size={13} /> Hall central <b>/</b> 2046
        </span>
      </section>
      <section id="eras" className="epochs wrap" aria-labelledby="era-title">
        <div className="section-heading">
          <div className="section-name">
            <Icon name="layers" size={22} />
            <h2 id="era-title">Les époques</h2>
          </div>
          <span className="section-line" />
          <span className="counter">
            04 <b>/</b> MUSÉES
          </span>
        </div>
        <div className="era-grid">
          {eras.map((_, i) => (
            <EraCard key={i} i={i} onClick={() => open('era', { era: i })} />
          ))}
        </div>
      </section>
      <footer className="wrap">
        <span>
          <i className="save-dot" />
          {storageOK ? 'Sauvegarde locale' : 'Sauvegarde indisponible'}
        </span>
        <div>
          <button onClick={() => open('credits')}>Crédits</button>
          <i /> <span>VERSION 0.1</span>
        </div>
      </footer>
    </>
  )
}
export { eraIcons }
