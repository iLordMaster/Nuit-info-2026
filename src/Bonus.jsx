import React, { useEffect, useRef, useState } from 'react'
import { Lab } from '../engine.js'
import photo from '../footprint.jpg'
import { Title, Icon, Button, Keeper, useMuseum } from './museum.jsx'
const initial = {
  photograph: false,
  ledger: false,
  scanned: false,
  history: [],
}
function read(key) {
  try {
    return {
      ...initial,
      ...JSON.parse(localStorage.getItem(key) || '{}'),
    }
  } catch {
    return initial
  }
}
export default function Bonus() {
  const { state, dispatch, announce, team } = useMuseum(),
    saveKey = team
      ? 'chronos.dossier.m17.equipe.' + team.room?.id
      : 'chronos.dossier.m17',
    [save, setSave] = useState(() => read(saveKey)),
    [tab, T] = useState('dossier'),
    [msg, M] = useState(''),
    [draft, D] = useState(''),
    [report, R] = useState(null),
    [reply, S] = useState('')
  useEffect(() => {
    try {
      localStorage.setItem(saveKey, JSON.stringify(save))
    } catch {}
  }, [save, saveKey])
  const [busy, setBusy] = useState(false),
    ticket = useRef(0)
  useEffect(
    () => () => {
      ticket.current++
    },
    [],
  )
  async function scan() {
    const r = Lab.analyse(draft)
    if (
      !r.n ||
      draft.trim().length < 12 ||
      r.n > 16 ||
      r.claims.some((c) => c.raw.length > 1200)
    ) {
      M('Saisissez de 1 à 16 phrases courtes et au moins 12 caractères.')
      return
    }
    const request = ++ticket.current
    setBusy(true)
    M('')
    const endpoint = document.querySelector(
      'meta[name="chronos-evidence"]',
    )?.content
    if (endpoint) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ claims: r.claims.map((c) => c.raw) }),
          signal: AbortSignal.timeout(25000),
        })
        if (res.ok) {
          const rows = await res.json()
          if (Array.isArray(rows) && rows.length === r.n)
            rows.forEach((row, i) => {
              const c = r.claims[i]
              if (c.state === 'open' && ['yes', 'no'].includes(row.state)) {
                c.state = row.state
                c.ref = row.ref
                c.why =
                  row.state === 'yes'
                    ? 'Le modèle local propose un rapprochement avec la référence.'
                    : 'Le modèle local signale une contradiction avec le document de référence.'
              }
            })
        }
      } catch {
        /* Le fonds indexé reste disponible hors connexion. */
      }
    }
    if (ticket.current !== request) return
    const no = r.claims.some((c) => c.state === 'no'),
      yes = r.claims.some((c) => c.state === 'yes'),
      unknown = r.claims.some((c) => c.state === 'open')
    r.label = no
      ? yes
        ? 'Éléments contradictoires'
        : 'Information trompeuse'
      : unknown
        ? yes
          ? 'Partiellement étayé'
          : 'Difficile à vérifier'
        : 'Information étayée'
    R(r)
    patch({ scanned: true })
    setBusy(false)
  }
  const patch = (obj) => setSave((v) => ({ ...v, ...obj })),
    select = (t) => {
      T(t)
      M('')
    }
  const history = save.history,
    prompt =
      history.length === 0
        ? Lab.first
        : history.length < 6
          ? Lab.next(history)
          : ''
  return (
    <>
      <Title>Le Dernier Témoin</Title>
      <p className="fine">Enquête annexe · Dossier M-17</p>
      <div className="tabs">
        {[
          ['dossier', 'Dossier'],
          ['scanner', 'Scanner'],
          ['vigie', 'Vigie'],
        ].map(([k, l]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => select(k)}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'dossier' && (
        <>
          <img
            className="photo-evidence"
            src={photo}
            alt="Empreinte d’une botte sur le sol lunaire, éclairée de côté."
          />
          <p>
            Le musée de 2046 expose un moulage présenté comme la première
            empreinte humaine sur Mars. Sa preuve est un tirage daté de juillet
            1969.
          </p>
          <details className="clue">
            <summary>
              <Icon name="file" />
              La planche-contact de 2006
            </summary>
            <p>
              La cote AS11-40-5878 identifie une photographie de Buzz Aldrin
              durant la mission Apollo 11. Le cliché documente une expérience
              sur le sol lunaire.
            </p>
            <a
              href="https://science.nasa.gov/resource/apollo-11-bootprint/"
              target="_blank"
              rel="noreferrer"
            >
              Consulter la fiche de la NASA ↗
            </a>
            <div className="choices">
              {[
                'Le moulage est martien.',
                'Le cliché documente une empreinte lunaire.',
              ].map((t, i) => (
                <button
                  key={t}
                  onClick={() =>
                    i
                      ? (patch({ photograph: true }),
                        M('Première pièce versée au dossier.'))
                      : M(
                          'La photographie permet de situer le tirage. Relisez sa cote.',
                        )
                  }
                >
                  {t}
                </button>
              ))}
            </div>
          </details>
          <details className="clue">
            <summary>
              <Icon name="file" />
              Le bordereau de 2046
            </summary>
            <p>
              P-17 désigne le tirage de comparaison dont le départ et la
              réception sont signés. Pour le moulage M-17, seule la réception au
              musée porte une signature.
            </p>
            <div className="choices">
              {[
                'La provenance du moulage est établie.',
                'Le transfert du prélèvement au dépôt reste sans preuve.',
              ].map((t, i) => (
                <button
                  key={t}
                  onClick={() =>
                    i
                      ? (patch({ ledger: true }),
                        M('Deuxième pièce versée au dossier.'))
                      : M(
                          'Observez la différence entre les deux numéros d’inventaire.',
                        )
                  }
                >
                  {t}
                </button>
              ))}
            </div>
          </details>
          <p className="fine">
            Pièces réunies · {Number(save.photograph) + Number(save.ledger)} / 2
            · Scanner {save.scanned ? 'consulté' : 'à consulter'}
          </p>
          <Button
            kind="primary"
            icon="shield"
            disabled={
              state.bonus || !save.photograph || !save.ledger || !save.scanned
            }
            onClick={() => {
              dispatch({ type: 'bonus' })
              announce(
                'Le cartel du tirage est corrigé. Attribution du moulage suspendue.',
                'success',
              )
            }}
          >
            {state.bonus ? 'Dossier résolu' : 'Signer le cartel corrigé'}
          </Button>
        </>
      )}
      {tab === 'scanner' && (
        <>
          <p>
            Comparez les affirmations d’un document aux références du dossier.
          </p>
          <div className="stock">
            {Lab.examples.map((e) => (
              <button
                key={e.name}
                disabled={busy}
                onClick={() => {
                  D(e.text)
                  R(null)
                }}
              >
                {e.name}
              </button>
            ))}
          </div>
          <label htmlFor="scan-text">Texte à expertiser</label>
          <textarea
            id="scan-text"
            disabled={busy}
            rows="4"
            value={draft}
            maxLength={5000}
            onChange={(e) => {
              D(e.target.value)
              R(null)
            }}
          />
          <Button icon="scan" onClick={scan} disabled={busy}>
            {busy ? 'Comparaison en cours…' : 'Comparer au fonds local'}
          </Button>
          {report && (
            <div className="paper">
              <h3>{report.label}</h3>
              {report.claims.map((c, i) => (
                <p key={i}>
                  <b>{c.raw}</b>
                  <br />
                  {c.why}
                </p>
              ))}
            </div>
          )}
        </>
      )}
      {tab === 'vigie' &&
        (history.length < 6 ? (
          <>
            <p>Vigie recueille votre déposition en six échanges.</p>
            <Keeper>{prompt}</Keeper>
            <label htmlFor="reply">
              Votre déposition · {history.length + 1} / 6
            </label>
            <textarea
              id="reply"
              value={reply}
              maxLength={900}
              rows="3"
              onChange={(e) => S(e.target.value)}
            />
            <div className="actions">
              <Button
                kind="primary"
                disabled={!reply.trim()}
                onClick={() => {
                  patch({
                    history: [
                      ...history,
                      {
                        question: prompt,
                        text: reply.trim(),
                        intent: Lab.intent(reply),
                      },
                    ],
                  })
                  S('')
                }}
              >
                Répondre à Vigie
              </Button>
              <Button onClick={() => S(Lab.agent(prompt))}>
                Suggérer une réponse
              </Button>
            </div>
          </>
        ) : (
          <>
            <Keeper>{Lab.verdict(history).headline}</Keeper>
            {Lab.verdict(history).reasons.map((s) => (
              <p key={s}>{s}</p>
            ))}
            <p className="fine">
              Ce verdict fait partie de la fiction. Le style d’une déposition ne
              suffit pas à établir une identité.
            </p>
            <Button onClick={() => patch({ history: [] })}>
              Rejouer l’audition
            </Button>
          </>
        ))}
      {msg && <p role="status">{msg}</p>}
    </>
  )
}
