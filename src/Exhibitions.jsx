import React, { useState } from 'react'
import { useMuseum, Icon, Title, Keeper, Button, Row } from './museum.jsx'
import {
  exhibits,
  eras,
  getEra,
  relics,
  directions,
  anomalies,
} from './data.js'
import { art, exhibitArt } from './visuals.js'
import { museumComplete, timeLabel, score } from './progress.js'
export function Hall() {
  const { state: s, open } = useMuseum(),
    n = s.era,
    count = s.restored.filter((i) => getEra(i) === n).length,
    ready = relics.filter(
      (a) => s.items[a.id] === 'sent' && getEra(a.to) === n,
    ).length
  return (
    <>
      <Title>Le Conservateur</Title>
      <Keeper>
        {museumComplete(s, n)
          ? 'Cette époque a retrouvé sa mémoire. Le portail vous attend.'
          : ready
            ? 'Le terminal a reçu un envoi pour cette période.'
            : eras[n].intro}
      </Keeper>
      <div className="progress-strip">
        <span>{eras[n].period}</span>
        <b>{count} / 4 expositions</b>
      </div>
      <Row
        icon="map"
        title="Explorer les ailes"
        detail="Choisir une salle sur le plan"
        onClick={() => open('map')}
      />
      <Row
        icon="archive"
        title="Archive suspecte"
        done={s.anomalies.includes(n)}
        detail="Confronter une affirmation à sa pièce justificative"
        onClick={() => open('anomaly')}
      />
      <Row
        icon="box"
        title="Terminal des artefacts"
        detail={
          ready
            ? ready + ' envoi à réceptionner'
            : 'Scanner, expédier ou recevoir un objet'
        }
        onClick={() => open('inventory')}
      />
      <Row
        icon="orbit"
        title="Portail temporel"
        detail="Rejoindre une autre époque"
        onClick={() => open('travel')}
      />
      {s.symbols.length === 4 && (
        <Row
          icon="gem"
          title="Serrure aux quatre sceaux"
          onClick={() => open('secret')}
        />
      )}
    </>
  )
}
export function Plan() {
  const { state: s, goRoom, open } = useMuseum(),
    n = s.era
  return (
    <>
      <Title>Plan du musée</Title>
      <p>
        {eras[n].name} · {eras[n].period}
      </p>
      <div className="plan">
        {[0, 1, -1, 2, 3].map((w, i) => {
          const id = n * 4 + w
          return (
            <button
              key={w}
              style={{
                gridArea: ['north', 'west', 'hall', 'east', 'south'][i],
              }}
              className={s.room === (w === -1 ? -1 : id) ? 'here' : ''}
              onClick={() => goRoom(w === -1 ? -1 : id)}
            >
              <Icon
                name={
                  w === -1
                    ? 'orbit'
                    : s.restored.includes(id)
                      ? 'check'
                      : 'layers'
                }
              />
              <small>{w === -1 ? 'Centre' : directions[w]}</small>
              <strong>{w === -1 ? 'Hall central' : exhibits[id].name}</strong>
            </button>
          )
        })}
      </div>
      <p className="fine">
        Touchez une salle pour vous y rendre. Les quatre ailes communiquent avec
        le hall central.
      </p>
      <Button icon="orbit" onClick={() => open('travel')}>
        Changer d’époque
      </Button>
    </>
  )
}
export function Exhibit({ id }) {
  const { state: s, open, dispatch, announce, replace } = useMuseum(),
    ex = exhibits[id],
    n = getEra(id),
    found = relics.find((r) => r.from === id),
    need = relics.find((r) => r.to === id)
  const hasDoc = s.notes.includes(id),
    repair = s.repairs.includes(id),
    label = s.labels.includes(id),
    done = s.restored.includes(id),
    needReady = !need || s.items[need.id] === 'installed'
  function restore() {
    dispatch({ type: 'restore', id })
    announce(ex.outcome, 'success')
    replace('restored', { id })
  }
  return (
    <>
      <div
        className="dossier-art"
        style={{ backgroundImage: 'url(' + exhibitArt(id) + ')' }}
      >
        <span>
          {directions[id % 4]} · {eras[n].period}
        </span>
      </div>
      <Title>{ex.name}</Title>
      <p className="fine">
        {n > 1
          ? 'Exposition prospective · récit fictif'
          : 'Collection historique'}{' '}
        · {done ? 'Restaurée' : 'Restauration en cours'}
      </p>
      <Row
        icon="file"
        title={hasDoc ? ex.item : 'Ouvrir le tiroir des archives'}
        detail={
          hasDoc
            ? 'Relire le document retrouvé'
            : 'Chercher le document de référence'
        }
        done={hasDoc}
        onClick={() => {
          dispatch({ type: 'note', id })
          open('document', { id })
        }}
      />
      <Row
        icon="box"
        title="Fouiller la réserve"
        detail={
          found && s.items[found.id]
            ? 'Objet récupéré'
            : 'Examiner les objets rangés derrière la vitrine'
        }
        onClick={() => open('reserve', { id })}
      />
      <Row
        icon="settings"
        title="Réparer le mécanisme"
        detail={
          repair
            ? 'Montage vérifié'
            : hasDoc
              ? ex.prompt
              : 'Retrouvez d’abord le document du tiroir'
        }
        done={repair}
        disabled={!hasDoc || repair}
        onClick={() => open('bench', { id })}
      />
      <Row
        icon="scan"
        title="Corriger le cartel"
        detail={
          label ? 'Légende authentifiée' : 'Comparer la légende aux archives'
        }
        done={label}
        disabled={!hasDoc || label}
        onClick={() => open('label', { id })}
      />
      {need && (
        <Row
          icon="box"
          title={need.name}
          done={needReady}
          detail={
            needReady
              ? 'Installé dans la vitrine'
              : s.items[need.id] === 'received'
                ? 'Installer cet objet reçu'
                : s.items[need.id] === 'sent'
                  ? 'Un envoi vous attend au terminal'
                  : s.items[need.id] === 'carried'
                    ? 'À transmettre par le terminal'
                    : 'Pièce manquante · consulter la piste'
          }
          disabled={needReady}
          onClick={() => {
            if (s.items[need.id] === 'received') {
              dispatch({ type: 'install', id: need.id })
              announce('Pièce installée dans la vitrine.', 'find')
            } else open('missing', { id: need.id })
          }}
        />
      )}
      {!done && (
        <div className="actions">
          <Button
            icon="power"
            kind="primary"
            disabled={!(repair && label && needReady)}
            onClick={restore}
          >
            Restaurer l’exposition
          </Button>
        </div>
      )}
      {done && <Keeper>{ex.outcome}</Keeper>}
    </>
  )
}
export function Document({ id }) {
  const { back } = useMuseum(),
    e = exhibits[id]
  return (
    <>
      <Title>{e.item}</Title>
      <div className="paper">
        <span>FONDS DU MUSÉE · PIÈCE {String(id + 1).padStart(3, '0')}</span>
        <h3>{e.name}</h3>
        <p>{e.text}</p>
        <small>
          {id >= 8
            ? 'Archive de fiction · prospective'
            : 'Transcription du Conservateur'}
        </small>
      </div>
      {e.source && (
        <a
          className="text-btn"
          href={e.source[1]}
          target="_blank"
          rel="noreferrer"
        >
          {e.source[0]}
          <Icon name="external" size={14} />
        </a>
      )}
      <div className="actions">
        <Button icon="back" onClick={back}>
          Retour à la vitrine
        </Button>
      </div>
    </>
  )
}
export function Reserve({ id }) {
  const { state: s, dispatch, announce, back } = useMuseum(),
    r = relics.find((a) => a.from === id),
    n = getEra(id),
    hasSeal = [0, 7, 11, 15].includes(id),
    [look, setLook] = useState(false)
  return (
    <>
      <Title>Réserve de la salle</Title>
      <p>
        {
          [
            'Des chemises cartonnées reposent au fond d’un tiroir de bois.',
            'Une boîte étiquetée « Observations » dépasse d’une armoire métallique.',
            'Un casier étanche conserve les pièces de la maquette.',
            'Un fin tiroir de cuivre est encastré dans le socle.',
          ][n]
        }
      </p>
      {r ? (
        <div className="relic">
          <Icon name="box" size={34} />
          <small>OBJET DÉPLACÉ</small>
          <h3>{r.name}</h3>
          <p>{r.mark}</p>
          <Button
            icon={s.items[r.id] ? 'check' : 'plus'}
            disabled={!!s.items[r.id]}
            onClick={() => {
              dispatch({ type: 'find', id: r.id })
              announce('Objet ajouté à l’inventaire.', 'find')
            }}
          >
            {s.items[r.id] ? 'Objet récupéré' : 'Prendre l’objet'}
          </Button>
        </div>
      ) : (
        <Keeper>
          Les fiches de rangement sont en ordre. Aucun objet déplacé dans ce
          compartiment.
        </Keeper>
      )}
      {hasSeal && (
        <>
          <button
            className="text-btn"
            onClick={() => {
              setLook(true)
              dispatch({ type: 'symbol', era: n })
              announce(eras[n].hidden, 'find')
            }}
          >
            <Icon name="search" size={16} />
            {s.symbols.includes(n)
              ? 'Revoir la gravure'
              : 'Examiner une gravure sous le socle'}
          </button>
          {(look || s.symbols.includes(n)) && <p>{eras[n].hidden}</p>}
        </>
      )}
      <div className="actions">
        <Button onClick={back}>Refermer la réserve</Button>
      </div>
    </>
  )
}
export function Missing({ id }) {
  const { state: s, open } = useMuseum(),
    r = relics.find((a) => a.id === id),
    origin = eras[getEra(r.from)]
  return (
    <>
      <Title>{r.name}</Title>
      <Keeper>
        {s.items[id] === 'sent'
          ? 'Un colis attend au terminal de réception de cette époque.'
          : s.items[id] === 'carried'
            ? 'Vous avez déjà cet objet. Expédiez-le vers sa période depuis le terminal.'
            : 'Le registre mentionne un objet égaré dans la réserve de « ' +
              exhibits[r.from].name +
              ' », à l’époque ' +
              origin.period +
              '.'}
      </Keeper>
      <Button
        icon="orbit"
        onClick={() => open(s.items[id] ? 'inventory' : 'travel')}
      >
        {s.items[id] ? 'Ouvrir le terminal' : 'Choisir une époque'}
      </Button>
    </>
  )
}
export function Inventory() {
  const { state: s, open, dispatch, announce } = useMuseum(),
    held = relics.filter((a) => s.items[a.id]),
    received = held.filter(
      (a) => s.items[a.id] === 'sent' && getEra(a.to) === s.era,
    )
  function collect(r) {
    dispatch({ type: 'receive', id: r.id })
    announce(
      'Colis réceptionné. Rendez-vous dans la salle correspondante.',
      'find',
    )
  }
  return (
    <>
      <Title>Inventaire</Title>
      <p>
        Le Conservateur assure le transport entre les terminaux des quatre
        époques.
      </p>
      {received.length > 0 && (
        <>
          <h3>Terminal de réception</h3>
          {received.map((r) => (
            <Row
              key={r.id}
              icon="box"
              title={r.name}
              detail="Récupérer le colis"
              onClick={() => collect(r)}
            />
          ))}
        </>
      )}
      <h3>
        Objets découverts <small>{held.length} / 8</small>
      </h3>
      {!held.length && (
        <div className="empty">
          <Icon name="box" size={30} />
          <p>
            Votre sac est vide. Fouillez la réserve d’une salle pour découvrir
            un premier artefact.
          </p>
        </div>
      )}
      {held.map((r) => {
        const status = s.items[r.id],
          canUse = status === 'received' && getEra(r.to) === s.era
        return (
          <Row
            key={r.id}
            icon="box"
            done={status === 'installed'}
            title={r.name}
            detail={
              {
                carried: 'Scanner et choisir la destination',
                sent: 'Au terminal · ' + eras[getEra(r.to)].period,
                received: 'À installer · ' + exhibits[r.to].name,
                installed: 'Installé · ' + exhibits[r.to].name,
              }[status]
            }
            disabled={status === 'installed'}
            onClick={() =>
              status === 'carried'
                ? open('send', { id: r.id })
                : canUse
                  ? open('map')
                  : status === 'sent' && getEra(r.to) === s.era
                    ? collect(r)
                    : open('travel')
            }
          />
        )
      })}
      <h3>
        Sceaux du musée <small>{s.symbols.length} / 4</small>
      </h3>
      <p>
        {s.symbols.length
          ? s.symbols
              .slice()
              .sort()
              .map((i) => eras[i].symbol)
              .join(' · ')
          : 'Certaines vitrines portent la marque de leur époque.'}
      </p>
    </>
  )
}
export function Send({ id }) {
  const { dispatch, back, announce, prefs } = useMuseum(),
    a = relics.find((r) => r.id === id),
    [message, msg] = useState('')
  return (
    <>
      <Title>Transport temporel</Title>
      <div className="scan-object">
        <Icon name="scan" size={36} />
        <h3>{a.name}</h3>
        <p>{a.mark}</p>
      </div>
      <p>Vers quel terminal faut-il expédier cet objet ?</p>
      <div className="choices">
        {eras.map((e, i) => (
          <button
            key={i}
            onClick={() => {
              if (i !== getEra(a.to)) {
                dispatch({ type: 'error', easy: prefs.easy })
                msg(
                  'La signature temporelle ne correspond pas. L’objet est toujours dans votre sac.',
                )
                return
              }
              dispatch({ type: 'send', id, era: i })
              announce('Transfert confirmé vers ' + e.period + '.', 'travel')
              back()
            }}
          >
            {e.period}
            <Icon name="send" />
          </button>
        ))}
      </div>
      {message && <Keeper>{message}</Keeper>}
    </>
  )
}
export function Anomaly() {
  const { state: s, dispatch, announce, prefs } = useMuseum(),
    n = s.era,
    a = anomalies[n],
    [read, setRead] = useState(false),
    [msg, setMsg] = useState('')
  const check = (correct) => {
    if (correct) {
      dispatch({ type: 'anomaly', era: n })
      announce('La pièce falsifiée est retirée des archives.', 'success')
    } else {
      dispatch({ type: 'error', easy: prefs.easy })
      setMsg(
        'Cette pièce ne permet pas de vérifier l’affirmation. Examinez la référence du dossier.',
      )
    }
  }
  return (
    <>
      <Title>Archive suspecte</Title>
      {s.anomalies.includes(n) ? (
        <Keeper>
          La falsification a été consignée. Le fonds de cette époque est
          corrigé.
        </Keeper>
      ) : (
        <>
          <div className="suspect-file" data-era={n}>
            <small>
              {
                [
                  'Dépêche municipale',
                  'Manifeste spatial',
                  'Rapport énergétique',
                  'Bulletin de prévision',
                ][n]
              }
            </small>
            <blockquote>« {a[0]} »</blockquote>
            <b>À AUTHENTIFIER</b>
          </div>
          <Row
            icon="file"
            title="Consulter le dossier de contrôle"
            onClick={() => setRead(true)}
          />
          {read && (
            <>
              <div className="paper">
                <p>{a[1]}</p>
              </div>
              <h3>Joindre une preuve au signalement</h3>
              <div className="choices">
                {[n % 2 === 0, n % 2 !== 0].map((ok) => (
                  <button key={String(ok)} onClick={() => check(ok)}>
                    {a[ok ? 2 : 3]}
                  </button>
                ))}
              </div>
            </>
          )}
          {msg && <Keeper>{msg}</Keeper>}
        </>
      )}
    </>
  )
}
export function Journal() {
  const { state: s, open } = useMuseum()
  return (
    <>
      <Title>Journal de mission</Title>
      <div className="stats">
        <div>
          <b>{s.restored.length}/16</b>
          <span>Expositions</span>
        </div>
        <div>
          <b>{s.anomalies.length}/4</b>
          <span>Anomalies</span>
        </div>
        <div>
          <b>{score(s)}</b>
          <span>Points</span>
        </div>
      </div>
      <h3>Restauration par époque</h3>
      {eras.map((e, i) => (
        <div className="journal-era" key={i}>
          <div>
            <strong>{e.name}</strong>
            <span>
              {(s.restored.filter((id) => getEra(id) === i).length +
                Number(s.anomalies.includes(i))) *
                20}{' '}
              %
            </span>
          </div>
          <progress
            max="5"
            value={
              s.restored.filter((id) => getEra(id) === i).length +
              Number(s.anomalies.includes(i))
            }
          />
        </div>
      ))}
      <h3>Documents recueillis</h3>
      {s.notes.length ? (
        s.notes.map((id) => (
          <Row
            key={id}
            icon="file"
            title={exhibits[id].item}
            detail={exhibits[id].name}
            onClick={() => open('document', { id })}
          />
        ))
      ) : (
        <p>Les pièces que vous consultez seront conservées ici.</p>
      )}
      <h3>Derniers événements</h3>
      {s.log.length ? (
        <ol className="log">
          {s.log
            .slice(-12)
            .reverse()
            .map((line, i) => (
              <li key={i}>{line}</li>
            ))}
        </ol>
      ) : (
        <p>La première page de votre mission est encore vierge.</p>
      )}
    </>
  )
}
export function Restored({ id }) {
  const { state: s, open, close } = useMuseum()
  return (
    <>
      <div
        className="dossier-art restored-art"
        style={{ backgroundImage: 'url(' + exhibitArt(id) + ')' }}
      >
        <div
          className="collection-seal"
          style={{ '--seal': eras[getEra(id)].color }}
        >
          <Icon
            name={['orbit', 'shield', 'layers', 'clock'][getEra(id)]}
            size={28}
          />
          <span>{String(id + 1).padStart(2, '0')} / 16</span>
        </div>
      </div>
      <Title>
        {museumComplete(s, getEra(id))
          ? 'Époque restaurée'
          : 'Exposition restaurée'}
      </Title>
      <h3>{exhibits[id].name}</h3>
      <Keeper>{exhibits[id].outcome}</Keeper>
      <p className="reward">+500 points</p>
      <div className="actions">
        <Button kind="primary" icon="map" onClick={() => open('map')}>
          Explorer une autre salle
        </Button>
        <Button onClick={close}>Contempler la vitrine</Button>
      </div>
    </>
  )
}
export function Secret() {
  const { state: s, dispatch, open, announce } = useMuseum(),
    [keys, set] = useState([]),
    [msg, show] = useState('')
  if (s.secret)
    return (
      <>
        <Title>Au-delà du temps</Title>
        <Keeper>
          Les quatre sceaux ont ouvert l’atelier d’origine. Sur une table repose
          le premier dossier du musée, une photographie d’empreinte dont le
          cartel a été échangé.
        </Keeper>
        <Row
          title="Le Dernier Témoin"
          detail="Enquête annexe · dossier M-17"
          icon="search"
          onClick={() => open('bonus')}
        />
      </>
    )
  const press = (i) => {
    const next = [...keys, i]
    set(next)
    if (next.length === 4) {
      if (next.join() === '0,1,2,3') {
        dispatch({ type: 'secret' })
        announce('Passage secret ouvert.', 'success')
      } else {
        set([])
        show(
          'La serrure revient au point de départ. Suivez l’ordre des époques.',
        )
      }
    }
  }
  return (
    <>
      <Title>La serrure des sceaux</Title>
      <p>
        Placez les quatre marques dans l’ordre chronologique de leur musée.
        Votre inventaire conserve les sceaux découverts.
      </p>
      <p className="reward">
        {keys.map((i) => eras[i].symbol).join(' · ') || '—  —  —  —'}
      </p>
      <div className="choices">
        {[2, 0, 3, 1].map((i) => (
          <button key={i} disabled={keys.includes(i)} onClick={() => press(i)}>
            {eras[i].symbol}
          </button>
        ))}
      </div>
      {msg && <Keeper>{msg}</Keeper>}
    </>
  )
}
export function Finale({ results = false }) {
  const { state: s, open, replace, home } = useMuseum()
  if (!results)
    return (
      <>
        <div
          className="final-art"
          style={{ backgroundImage: 'url(' + art('hall') + ')' }}
        />
        <Title>La dernière vitrine</Title>
        <Keeper>
          Vous cherchiez notre plus grande invention. Regardez ce qui relie ces
          objets. Une observation devient un outil, une idée traverse les
          frontières, une génération reprend le travail d’une autre. La pièce
          maîtresse de ce musée, c’est notre capacité à coopérer.
        </Keeper>
        <Button arrow kind="primary" onClick={() => replace('results')}>
          Découvrir le bilan
        </Button>
      </>
    )
  return (
    <>
      <Title>Chronologie restaurée</Title>
      <p>Les quatre musées ont retrouvé leur mémoire.</p>
      <div className="result-score">
        <Icon name="trophy" size={34} />
        <strong>{score(s).toLocaleString('fr-FR')}</strong>
        <span>points au total</span>
      </div>
      <dl className="result-lines">
        {[
          ['Temps de mission', timeLabel(s.elapsed)],
          [
            'Bonus de temps',
            Math.max(0, 5000 - 2 * Math.floor(s.elapsed)) + ' pts',
          ],
          ['Expositions restaurées', '16 / 16'],
          [
            'Artefacts installés',
            Object.values(s.items).filter((v) => v === 'installed').length +
              ' / 8',
          ],
          ['Sceaux découverts', s.symbols.length + ' / 4'],
          [
            'Précision',
            Math.round(
              (100 * (s.submissions - s.mistakes)) / Math.max(1, s.submissions),
            ) + ' %',
          ],
          [
            'Indices consultés',
            Object.values(s.hints).reduce((a, b) => a + b, 0),
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="actions">
        <Button kind="primary" onClick={home}>
          Revenir à l’accueil
        </Button>
        {s.symbols.length === 4 && (
          <Button onClick={() => open('secret')}>La salle secrète</Button>
        )}
      </div>
    </>
  )
}
