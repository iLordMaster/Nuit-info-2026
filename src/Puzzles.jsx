import React, { useState } from 'react'
import { Button, Icon, Keeper, Title, useMuseum } from './museum.jsx'
import { exhibits } from './data.js'
import { exhibitArt } from './visuals.js'
const scrambled = [1, 2, 0]
function Sequence({ steps, value, change }) {
  return (
    <div className="sequence">
      <div className="sockets">
        {steps.map((_, i) => (
          <button
            key={i}
            disabled={value[i] === undefined}
            aria-label={'Retirer la pièce ' + (i + 1)}
            onClick={() => change(value.filter((_, j) => i !== j))}
          >
            <small>0{i + 1}</small>
            <b>{steps[value[i]] || '—'}</b>
          </button>
        ))}
      </div>
      <div className="stock">
        {scrambled.map((i) => (
          <button
            key={i}
            disabled={value.includes(i)}
            onClick={() => change([...value, i])}
          >
            <Icon name="plus" size={15} />
            {steps[i]}
          </button>
        ))}
      </div>
    </div>
  )
}
function Dials({ labels, value, change }) {
  function adjust(i, dir) {
    change(value.map((n, j) => (j === i ? (n + dir + 10) % 10 : n)))
  }
  return (
    <div className="dials">
      {labels.map((label, i) => (
        <div key={label}>
          <span>{label}</span>
          <button
            aria-label={'Augmenter ' + label}
            onClick={() => adjust(i, 1)}
          >
            <Icon name="plus" />
          </button>
          <div
            className="meter"
            style={{ '--angle': -120 + value[i] * 26.67 + 'deg' }}
          >
            <i />
            <b>{value[i]}</b>
          </div>
          <button
            aria-label={'Diminuer ' + label}
            onClick={() => adjust(i, -1)}
          >
            <Icon name="minus" />
          </button>
        </div>
      ))}
    </div>
  )
}
function PhotoTiles({ id, value, change }) {
  return (
    <div className="photo-puzzle">
      <div className="tiles">
        {value.map((n, i) => (
          <button
            key={i}
            aria-label={
              'Tourner le fragment ' +
              (i + 1) +
              ', orientation ' +
              n * 90 +
              ' degrés'
            }
            onClick={() =>
              change(value.map((v, j) => (j === i ? (v + 1) % 4 : v)))
            }
          >
            <span
              style={{
                backgroundImage: 'url(' + exhibitArt(id) + ')',
                backgroundPosition:
                  (i % 2 ? 'right' : 'left') + ' ' + (i < 2 ? 'top' : 'bottom'),
                transform: 'rotate(' + n * 90 + 'deg)',
              }}
            />
            <Icon name="rotate" size={14} />
          </button>
        ))}
      </div>
      <div className="sample">
        <img
          src={exhibitArt(id)}
          alt="Modèle de la planche complète à reconstituer"
        />
        <small>Tirage de référence</small>
      </div>
    </div>
  )
}
const mazes = [
  ['00100', '10101', '10001', '11100', '00010'],
  ['00111', '10001', '10101', '10100', '10010'],
]
function Maze({ id, pos, change }) {
  const rows = mazes[id === 11 ? 0 : 1],
    goal = 24
  function step(dx, dy) {
    const x = (pos % 5) + dx,
      y = Math.floor(pos / 5) + dy
    if (x >= 0 && x < 5 && y >= 0 && y < 5 && rows[y][x] === '0')
      change(y * 5 + x)
  }
  function arrows(e) {
    const d = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }[e.key]
    if (d) {
      e.preventDefault()
      step(...d)
    }
  }
  return (
    <div className="maze-wrap" onKeyDown={arrows}>
      <div
        className="maze"
        tabIndex={0}
        aria-label={
          'Carte. Position ligne ' +
          (Math.floor(pos / 5) + 1) +
          ', colonne ' +
          ((pos % 5) + 1) +
          '. Utilisez les flèches ou les boutons.'
        }
      >
        {rows
          .join('')
          .split('')
          .map((wall, i) => (
            <span key={i} className={wall === '1' ? 'wall' : ''}>
              {pos === i ? (
                <Icon name={id === 11 ? 'compass' : 'gem'} />
              ) : i === goal ? (
                <Icon name="star" />
              ) : null}
            </span>
          ))}
      </div>
      <div className="maze-controls">
        {[
          ['back', -1, 0, 'Gauche'],
          ['up', 0, -1, 'Haut'],
          ['down', 0, 1, 'Bas'],
          ['arrow', 1, 0, 'Droite'],
        ].map(([ico, x, y, label]) => (
          <button key={ico} aria-label={label} onClick={() => step(x, y)}>
            <Icon name={ico} />
          </button>
        ))}
      </div>
    </div>
  )
}
const instruments = [
  'Photomètre de transit','Paillasse d’immunologie','Registre distribué','Table lumineuse du prototype',
  'Circuit neuronal','Console d’allumage','Séquenceur de vaccin','Interféromètre de M87',
  'Canal de traduction','Poste de distribution','Table clinique Aurore','Sas de navigation lunaire',
  'Analyseur de clés','Portique de calibration','Interface motrice','Cryostat quantique'
]
export function Bench({ id }) {
  const ex = exhibits[id],
    { dispatch, prefs, back, announce, beep } = useMuseum()
  const [value, set] = useState(() =>
      ex.type === 'order'
        ? []
        : ex.type === 'dial'
          ? [0, 0, 0]
          : ex.type === 'tiles'
            ? [1, 3, 2, 1]
            : 0,
    ),
    [message, msg] = useState('')
  function adjust(value) {
    set(value)
    beep('tap')
  }
  const correct =
    ex.type === 'order'
      ? value.join() === '0,1,2'
      : ex.type === 'dial'
        ? value.join() === ex.values.join()
        : ex.type === 'tiles'
          ? value.every((v) => v === 0)
          : value === 24
  function verify() {
    if (!correct) {
      dispatch({ type: 'error', easy: prefs.easy })
      msg('Le mécanisme résiste. Comparez le montage à votre document.')
      return
    }
    dispatch({ type: 'repair', id })
    announce('Le mécanisme répond à nouveau.', 'success')
    back()
  }
  return (
    <>
      <div className={'instrument-face instrument-'+ex.type} style={{backgroundImage:'linear-gradient(90deg,#0b1018f5,#151c2399,transparent),url('+exhibitArt(id)+')'}}>
        <small>Atelier de restauration</small>
        <Title>{instruments[id]}</Title>
        <span>{ex.name}</span>
      </div>
      <p className="lead">{ex.prompt}</p>
      {id === 0 && (
        <figure className="signal-chart">
          <figcaption>
            Relevé photométrique <span>Flux relatif</span>
          </figcaption>
          <svg
            viewBox="0 0 300 48"
            preserveAspectRatio="none"
            role="img"
            aria-label="Trois creux aux positions 2, 5 et 8"
          >
            <path
              d="M0 13H300 M0 36H300"
              fill="none"
              stroke="#444c46"
              strokeWidth=".7"
            />
            <polyline
              points="0,12 20,13 42,11 54,13 60,35 69,13 92,12 115,14 135,13 145,12 150,35 158,13 180,12 203,14 226,12 234,13 240,35 248,13 272,12 300,13"
              fill="none"
              stroke="#dfbb79"
              strokeWidth="2"
            />
          </svg>
          <div>
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i}>{i}</span>
            ))}
          </div>
        </figure>
      )}
      {ex.type === 'order' ? (
        <Sequence steps={ex.steps} value={value} change={adjust} />
      ) : ex.type === 'dial' ? (
        <Dials labels={ex.labels} value={value} change={adjust} />
      ) : ex.type === 'tiles' ? (
        <PhotoTiles id={id} value={value} change={adjust} />
      ) : (
        <Maze id={id} pos={value} change={adjust} />
      )}
      <details className="clue">
        <summary>
          <Icon name="file" />
          {ex.item}
        </summary>
        <p>{ex.text}</p>
      </details>
      <Hint id={id} />
      {message && <Keeper>{message}</Keeper>}
      <div className="actions">
        <Button kind="primary" icon="power" onClick={verify}>
          Tester le montage
        </Button>
      </div>
    </>
  )
}
export function Hint({ id }) {
  const { state: s, dispatch, prefs } = useMuseum(),
    level = s.hints[id] || 0,
    e = exhibits[id]
  const hints = {
    order: [
      'Repérez le début et la fin du processus dans le document.',
      'Commencez par « ' +
        e.steps?.[0] +
        ' », puis choisissez « ' +
        e.steps?.[1] +
        ' ».',
    ],
    dial: [
      'Chaque cadran correspond à un repère précis du document.',
      'Les cadrans suivent cet ordre : ' + e.values?.join(' · ') + '.',
    ],
    tiles: [
      'Les quatre fragments tournent sur place. Comparez-les au tirage miniature.',
      'Chaque pression tourne la pièce d’un quart de tour. L’orientation correcte de chaque fragment est de zéro degré.',
    ],
    maze: [
      'Le fanion se trouve en bas à droite. Les cases hachurées sont infranchissables.',
      'Partez à droite depuis le départ, puis descendez. Recherchez le passage vers le bord droit.',
    ],
  }
  return (
    <div className="hints">
      {level > 0 && <Keeper>{hints[e.type][level - 1]}</Keeper>}
      {level < 2 && (
        <button
          className="text-btn"
          onClick={() => dispatch({ type: 'hint', id, easy: prefs.easy })}
        >
          <Icon name="bulb" size={16} />
          {level
            ? 'Indice précis' + (prefs.easy ? '' : ' (−25 pts)')
            : 'Demander un indice'}
        </button>
      )}
    </div>
  )
}
export function LabelPuzzle({ id }) {
  const ex = exhibits[id],
    { dispatch, prefs, back, announce } = useMuseum(),
    [msg, setMsg] = useState('')
  const [year, setYear] = useState(2012),
    [selected, setSelected] = useState(null)
  const choose = (i) => {
    if (i === ex.correct) {
      dispatch({ type: 'label', id })
      announce('Le cartel correspond maintenant à l’archive.', 'find')
      back()
    } else {
      dispatch({ type: 'error', easy: prefs.easy })
      setMsg(
        'Cette légende ne correspond pas au document retrouvé. Relisez la pièce avant de réessayer.',
      )
    }
  }
  return (
    <>
      <Title>Corriger le cartel</Title>
      <p className="lead">{ex.question}</p>
      <details className="clue">
        <summary>
          <Icon name="file" />
          {ex.item}
        </summary>
        <p>{ex.text}</p>
      </details>
      {id === 3 ? (
        <section className="dating-desk">
          <label htmlFor="restoration-year">Molette de datation</label>
          <output htmlFor="restoration-year">{year}</output>
          <input
            id="restoration-year"
            aria-label="Année du cartel"
            type="range"
            min="2000"
            max="2016"
            step="1"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
          <div className="year-ends">
            <span>2000</span>
            <span>2016</span>
          </div>
          <Button
            kind="primary"
            onClick={() => choose(ex.answers.indexOf(String(year)))}
          >
            Graver cette date
          </Button>
        </section>
      ) : (
        <section className="proof-desk">
          <div className="choices">
            {ex.answers.map((a, i) => (
              <button
                key={a}
                aria-pressed={selected === i}
                onClick={() => setSelected(i)}
              >
                <span>{String.fromCharCode(65 + i)}</span>
                {a}
              </button>
            ))}
          </div>
          <Button
            icon="shield"
            kind="primary"
            disabled={selected === null}
            onClick={() => choose(selected)}
          >
            Sceller le cartel
          </Button>
        </section>
      )}
      {msg && <Keeper>{msg}</Keeper>}
    </>
  )
}
