import { mountWorkshopPlan } from './workshopPlan.js'
import React, { useEffect, useRef, useState } from 'react'
import { useMuseum, Icon, Button } from './museum.jsx'
import { eras, directions, exhibits } from './data.js'
import { art, eraArt, exhibitArt } from './visuals.js'
import { workshops, stageOf } from './workshops.js'
import { visitGuide } from './visitGuide.js'
import { timeLabel } from './progress.js'
export default function World() {
  const m = useMuseum(),
    {
      state: s,
      open,
      dispatch,
      prefs,
      depth,
      trip,
      land,
      party,
      team,
      arrival,
    } = m
  const canvas = useRef(),
    engine = useRef(),
    planCanvas = useRef(),
    plan = useRef(),
    latest = useRef(m)
  latest.current = m
  const [status, setStatus] = useState('chargement'),
    [aim, setAim] = useState(''),
    [nearAction, setNearAction] = useState('')
  function interact(id, kind) {
    const { state, open, arrival } = latest.current
    if (state.ended) return open('reunion')
    if (arrival) return open('intro')
    const target = id ?? state.room
    if (kind === 'hall' || target < 0) open('discoveries')
    else open('lesson', { id: target })
  }
  useEffect(() => {
    let gone = false
    setStatus('chargement')
    setNearAction('')
    import('./gallery.js')
      .then(({ mountGallery }) => {
        if (gone || !canvas.current) return
        const current = latest.current
        engine.current = mountGallery(canvas.current, {
          era: s.era,
          arrival,
          onAim: setAim,
          onPause: () => {
            if (!latest.current.depth && !latest.current.trip)
              latest.current.open('pause')
          },
          room: current.state.room,
          restored: current.state.restored,
          party: current.party,
          onRoom: (id) => dispatch({ type: 'room', id }),
          onUse: interact,
          onTask: (action) => latest.current.dispatch(action),
          onReach: setNearAction,
          onMiss: (text) => latest.current.announce(text, 'miss'),
          onFailure: () => {
            if (!gone) setStatus('illustration')
          },
        })
        engine.current.syncTasks(current.state)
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
  }, [s.era, arrival, dispatch, party])
  useEffect(() => {
    engine.current?.setActive(status === '3d' && !depth && !trip)
  }, [depth, trip, status])
  useEffect(() => {
    engine.current?.setReduced(prefs.motion === 'reduit')
  }, [prefs.motion])
  useEffect(() => {
    engine.current?.syncTasks(s)
  }, [s.restored, s.taskSteps, status])
  useEffect(() => {
    engine.current?.restore(s.restored)
  }, [s.restored, status])
  useEffect(() => {
    if (status !== 'illustration' || arrival || !planCanvas.current) return
    plan.current = mountWorkshopPlan(planCanvas.current, () => ({
      ...latest.current,
      setReach: setNearAction,
    }))
    return () => {
      plan.current?.dispose()
      plan.current = null
    }
  }, [status, arrival, s.era])
  const controls = status === 'illustration' ? plan : engine
  const showFutureGuide = !arrival && !trip && !!exhibits[s.room]?.guideName
  function openFutureGuide() {
    open('futureGuide', { id: controls.current?.aimedExhibit() })
  }
  function guideShortcut(e) {
    if (
      showFutureGuide && !depth && e.key.toLowerCase() === 'g' &&
      !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey
    ) {
      e.preventDefault()
      openFutureGuide()
    }
  }
  const guide = visitGuide(s)
  useEffect(() => {
    engine.current?.markDestination(guide.id)
  }, [guide.id, s.era, arrival, status])
  function followGuide() {
    if (guide.panel) open(guide.panel, guide.id == null ? {} : { id: guide.id })
    else controls.current?.actNearby()
  }
  const area = arrival
    ? 'Pavillon des inventions'
    : s.room < 0
      ? 'Hall central'
      : exhibits[s.room].name
  return (
    <section id="game" aria-label="Exploration du musée" onKeyDown={guideShortcut}>
      <div
        className="world-frame"
        style={{
          backgroundImage:
            'url(' +
            (arrival
              ? art('hall')
              : s.room < 0
                ? eraArt(s.era)
                : exhibitArt(s.room)) +
            ')',
        }}
      >
        <canvas
          key={s.era + '-' + arrival}
          ref={canvas}
          className={status === '3d' ? 'ready' : ''}
          tabIndex={0}
          aria-label="Vue du musée. Déplacez-vous avec les flèches, ZQSD ou WASD. Glissez pour regarder."
        />
        {status === 'illustration' && !arrival && (
          <canvas
            ref={planCanvas}
            className="walking-plan ready"
            tabIndex={0}
            aria-label="Plan de déplacement. Marchez jusqu’aux pièces dorées avec les flèches."
          />
        )}
        <div className="frame-shade" />
        {status === '3d' && !depth && !trip && (
          <div
            className={'museum-aim ' + (aim ? 'focused' : '')}
            aria-hidden="true"
          >
            <i />
            {aim && <span>{aim}</span>}
          </div>
        )}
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
              {s.restored.filter((id) => Math.floor(id / 4) === s.era).length} /
              4 objets
            </span>
          </div>
          {showFutureGuide && (
            <Button
              icon="book"
              className="future-guide-trigger"
              aria-haspopup="dialog"
              aria-keyshortcuts="G"
              onClick={openFutureGuide}
            >
              Le Guide du futur{' '}
              <kbd className="desktop-look" aria-hidden="true">G</kbd>
            </Button>
          )}
        </div>
        <div className="game-location">
          <span className="meta">
            {arrival
              ? 'MUSÉE DE L’HUMANITÉ · 2046'
              : eras[s.era].period +
                '  /  ' +
                (s.room < 0
                  ? 'ROTONDE'
                  : 'AILE ' + directions[s.room % 4].toUpperCase())}
          </span>
          <h2>{area}</h2>
          {!arrival && !trip && (
            <ul className="task-track" aria-label="Missions de votre époque">
              {workshops.slice(s.era * 4, s.era * 4 + 4).map((steps, i) => {
                const id = s.era * 4 + i,
                  n = stageOf(s, id),
                  done = n === steps.length
                return (
                  <li
                    key={id}
                    className={done ? 'done' : n ? 'started' : ''}
                    title={exhibits[id].name}
                  >
                    <Icon
                      name={done ? 'check' : n ? 'activity' : 'layers'}
                      size={13}
                    />
                    <span>{exhibits[id].name}</span>
                    <b>{done ? 'Terminée' : n + '/' + steps.length}</b>
                  </li>
                )
              })}
            </ul>
          )}
          <div
            className="world-objective"
            aria-live="polite"
            aria-atomic="true"
          >
            <strong>
              <Icon name="compass" size={14} /> Prochaine étape
            </strong>
            <span>
              {guide.text}
              {status === '3d' && guide.id != null && !guide.panel
                ? ' Suivez le repère doré.'
                : ''}
            </span>
          </div>
        </div>
        {(status === '3d' || (status === 'illustration' && !arrival)) && (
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
                  controls.current?.move(code, true)
                }}
                onPointerUp={() => controls.current?.move(code, false)}
                onPointerCancel={() => controls.current?.move(code, false)}
                onLostPointerCapture={() => controls.current?.move(code, false)}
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
            onClick={followGuide}
            disabled={!!trip || (!guide.panel && !nearAction)}
          >
            {guide.panel
              ? guide.label
              : nearAction || 'Approchez-vous de la pièce'}
          </Button>
          {status === '3d' && (
            <small>
              <span className="desktop-look">
                Cliquez dans la vue pour viser · Échap pour le menu
              </span>
              <span className="touch-look">
                Glissez pour regarder · Touchez un objet
              </span>
            </small>
          )}
          {status === 'illustration' && (
            <small>Visite en plan · déplacez-vous jusqu’aux pièces</small>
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
          ['map', 'Mes quatre objets', 'discoveries'],
          ['layers', 'Progression', 'teamProgress'],
        ].map(([icon, label, key]) => (
          <button
            disabled={!!trip}
            key={key}
            onClick={() => open(s.ended ? 'reunion' : arrival ? 'intro' : key)}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
