import React, { useEffect, useRef, useState } from 'react'
import { useMuseum, Icon, Button } from './museum.jsx'
import { eras, directions, exhibits } from './data.js'
import { art, eraArt, exhibitArt } from './visuals.js'
import { timeLabel } from './progress.js'
export default function World() {
  const m = useMuseum(),
    { state: s, open, dispatch, prefs, depth, trip, land, party, team } = m
  const canvas = useRef(),
    engine = useRef(),
    latest = useRef(m)
  latest.current = m
  const [status, setStatus] = useState('chargement'),
    [near, setNear] = useState(null)
  function interact(id, kind) {
    const { state, open, dispatch } = latest.current
    if (!state.started) open('intro')
    else if ((id ?? state.room) >= 0) {
      const target = id ?? state.room
      if (kind === 'document') {
        dispatch({ type: 'note', id: target })
        open('document', { id: target })
      } else open(kind === 'reserve' ? 'reserve' : 'exhibit', { id: target })
    } else open('hall')
  }
  useEffect(() => {
    let gone = false
    setStatus('chargement')
    setNear(null)
    import('./gallery.js')
      .then(({ mountGallery }) => {
        if (gone || !canvas.current) return
        const current = latest.current
        engine.current = mountGallery(canvas.current, {
          era: s.era,
          arrival: !s.started,
          room: current.state.room,
          restored: current.state.restored,
          party: current.party,
          onRoom: (id) => dispatch({ type: 'room', id }),
          onUse: interact,
          onNearby: setNear,
          onFailure: () => setStatus('illustration'),
        })
        engine.current.setActive(!current.depth && !current.trip)
        engine.current.setReduced(current.prefs.motion === 'reduit')
        setStatus('3d')
      })
      .catch(() => {
        if (!gone) setStatus('illustration')
      })
    return () => {
      gone = true
      engine.current?.dispose()
      engine.current = null
    }
  }, [s.era, s.started, dispatch, party])
  useEffect(() => {
    engine.current?.setActive(!depth && !trip)
  }, [depth, trip])
  useEffect(() => {
    engine.current?.setReduced(prefs.motion === 'reduit')
  }, [prefs.motion])
  useEffect(() => {
    engine.current?.go(s.room)
  }, [s.room])
  useEffect(() => {
    engine.current?.restore(s.restored)
  }, [s.restored, status])
  const area = !s.started
    ? 'Hall d’accueil'
    : s.room < 0
      ? 'Hall central'
      : exhibits[s.room].name
  return (
    <section id="game" aria-label="Exploration du musée">
      <div
        className="world-frame"
        style={{
          backgroundImage:
            'url(' +
            (!s.started
              ? art('hall')
              : s.room < 0
                ? eraArt(s.era)
                : exhibitArt(s.room)) +
            ')',
        }}
      >
        <canvas
          key={s.era + '-' + s.started}
          ref={canvas}
          className={status === '3d' ? 'ready' : ''}
          tabIndex={0}
          aria-label="Vue du musée. Déplacez-vous avec les flèches, ZQSD ou WASD. Glissez pour regarder."
        />
        <div className="frame-shade" />
        <div className="game-top">
          {team ? (
            <Button icon="radio" onClick={() => open('lobby')}>
              Équipe · {team.players.length}/4
            </Button>
          ) : (
            <Button icon="pause" onClick={() => open('pause')}>
              Pause
            </Button>
          )}
          <div className="readouts">
            <span>
              <Icon name="clock" />
              {timeLabel(s.elapsed)}
            </span>
            <span>
              <Icon name="layers" />
              {s.restored.length} / 16
            </span>
          </div>
        </div>
        <div className="game-location">
          <span className="meta">
            {!s.started
              ? 'MUSÉE DE L’HUMANITÉ · 2046'
              : eras[s.era].period +
                '  /  ' +
                (s.room < 0
                  ? 'ROTONDE'
                  : 'AILE ' + directions[s.room % 4].toUpperCase())}
          </span>
          <h2>{area}</h2>
          <p>
            {!s.started
              ? 'Un objet suspendu au centre du hall trouble les horloges.'
              : s.room < 0
                ? 'Choisissez une aile du musée ou consultez le Conservateur.'
                : s.restored.includes(s.room)
                  ? 'Exposition restaurée.'
                  : 'Examinez la vitrine et ses réserves.'}
          </p>
        </div>
        {status === '3d' && (
          <div className="dpad" aria-label="Déplacements">
            {[
              ['KeyW', 'up', 'Avancer'],
              ['KeyA', 'back', 'Gauche'],
              ['KeyS', 'down', 'Reculer'],
              ['KeyD', 'arrow', 'Droite'],
            ].map(([code, icon, label]) => (
              <button
                key={code}
                aria-label={label}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  engine.current?.move(code, true)
                }}
                onPointerUp={() => engine.current?.move(code, false)}
                onPointerCancel={() => engine.current?.move(code, false)}
                onLostPointerCapture={() => engine.current?.move(code, false)}
              >
                <Icon name={icon} />
              </button>
            ))}
          </div>
        )}
        <div className="world-use">
          <Button
            kind="primary"
            icon="scan"
            onClick={() => interact(undefined, near)}
          >
            {!s.started
              ? 'Examiner le noyau'
              : s.room < 0
                ? 'Le Conservateur'
                : near === 'reserve'
                  ? 'Fouiller la réserve'
                  : near === 'document'
                    ? 'Lire le document'
                    : 'Examiner la vitrine'}
          </Button>
          {status === '3d' && <small>Glissez pour regarder</small>}
          {status === 'illustration' && (
            <small>Visite illustrée · navigation par le plan</small>
          )}
        </div>
        {trip && (
          <div
            className="transit"
            style={{
              backgroundImage:
                'linear-gradient(0deg,#080b0ee8,#1014157a),url(' +
                eraArt(trip.era) +
                ')',
            }}
          >
            <div className="portal-glyph" />
            <span className="meta">TRANSIT TEMPOREL</span>
            <h2>{eras[trip.era].period}</h2>
            <p>{eras[trip.era].name}</p>
            <button onClick={land}>
              Passer l’animation <Icon name="chevron" />
            </button>
          </div>
        )}
      </div>
      <div className="toolbar">
        {[
          ['map', 'Plan du musée', 'map'],
          ['orbit', 'Voyager', 'travel'],
          ['box', 'Inventaire', 'inventory'],
          ['book', 'Journal', 'journal'],
        ].map(([icon, label, key]) => (
          <button key={key} onClick={() => open(!s.started ? 'intro' : key)}>
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
