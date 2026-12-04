import React, { useEffect, useState } from 'react'
import { Button, Icon, Title, useMuseum } from '../museum.jsx'
import { eras, exhibits } from '../data.js'
import { Projection } from '../Discovery.jsx'
import { checkpoint } from './campaign.js'
import { savedRooms } from './rooms.js'
import './lobby.css'

export function Lobby() {
  const { party, team, connectTeam, leaveTeam, close } = useMuseum()
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('chronos.nom') || ''
    } catch {
      return ''
    }
  })
  const [code, setCode] = useState(
    () =>
      new URLSearchParams(location.search)
        .get('salon')
        ?.toUpperCase()
        .slice(0, 6) || '',
  )
  const [saved] = useState(checkpoint),
    [rooms] = useState(savedRooms),
    [selected, setSelected] = useState(
      rooms[0]?.room.id || (saved ? 'legacy' : ''),
    ),
    [roomName, setRoomName] = useState(''),
    [available, setAvailable] = useState([])
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [copied, setCopied] = useState(false)
  useEffect(() => {
    if (team || location.protocol === 'file:') return
    let active = true
    let release
    import('./hall.js')
      .then((m) => m.grandHall())
      .then((hub) => {
        if (!active) return
        const directory = hub.doc.getMap('roomDirectory')
        const sessions = hub.doc.getMap('openSessions')
        const refresh = () => {
          const rooms = []
          for (const [code, session] of sessions) {
            const room = directory.get(session?.roomId)
            if (
              typeof room?.name === 'string' &&
              Date.now() - session.lastSeen < 60000
            )
              rooms.push({ code, name: room.name, players: session.players })
          }
          setAvailable(rooms)
        }
        directory.observe(refresh)
        sessions.observe(refresh)
        const timer = setInterval(refresh, 5000)
        refresh()
        release = () => {
          clearInterval(timer)
          directory.unobserve(refresh)
          sessions.unobserve(refresh)
        }
      })
      .catch(() => {
        if (active) setError('Grand Hall inaccessible. Ouvrez le jeu en HTTPS.')
      })
    return () => {
      active = false
      release?.()
    }
  }, [!!team])
  async function enter(hosting, joinCode = code) {
    if (busy) return
    if (!hosting && !/^[A-Z2-9]{6}$/.test(joinCode)) {
      setError('Saisissez les six caractères du code du salon.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const visitor = name.trim() || (hosting ? 'Archiviste' : 'Explorateur')
      try {
        localStorage.setItem('chronos.nom', visitor)
      } catch {}
      await connectTeam({
        hosting,
        name: visitor,
        code: joinCode,
        roomName: roomName.trim() || 'Expédition de ' + visitor,
        savedRoom: hosting
          ? rooms.find((entry) => entry.room.id === selected)?.room
          : null,
        resume: hosting && selected === 'legacy' ? saved : null,
      })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  function downloadDocument() {
    const file = new Blob([JSON.stringify(party.exportDocument(), null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = 'chronos-' + team.room.id + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function copy() {
    const link = team.invite
    try {
      if (!navigator.clipboard) throw new Error()
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      const input = document.getElementById('invite-link')
      input.focus()
      input.select()
      try {
        setCopied(document.execCommand('copy'))
      } catch {}
    }
  }
  if (!team)
    return (
      <>
        <Title>Expédition en équipe</Title>
        <p>
          Partez à deux ou à quatre. Chacun explore une époque différente.
          Répondez aux questions des quatre objets de votre époque pour
          retrouver votre équipe.
        </p>
        {location.protocol === 'file:' ? (
          <p className="keeper">
            Pour jouer à plusieurs, ouvrez CHRONOS en ligne sur le site HTTPS du
            musée. L’édition HTML hors connexion permet de jouer en solo.
          </p>
        ) : (
          <>
            <label className="lobby-field">
              Votre nom
              <input
                maxLength={24}
                autoComplete="nickname"
                placeholder="Nom de visiteur"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <section className="lobby-section">
              <h3>Héberger une partie</h3>
              <p>
                Votre navigateur conserve la progression de l’équipe. Gardez cet
                onglet ouvert pendant la visite.
              </p>
              {(rooms.length > 0 || saved) && (
                <label className="lobby-field">
                  Sauvegarde d’équipe
                  <select
                    value={selected}
                    onChange={(e) => setSelected(e.target.value)}
                  >
                    <option value="">Nouvelle expédition</option>
                    {rooms.map(({ room, restored }) => (
                      <option value={room.id} key={room.id}>
                        {room.name} · {restored}/16
                      </option>
                    ))}
                    {saved && (
                      <option value="legacy">
                        Ancienne sauvegarde · {saved.restored.length}/16
                      </option>
                    )}
                  </select>
                </label>
              )}
              {(!selected || selected === 'legacy') && (
                <label className="lobby-field">
                  Nom du salon
                  <input
                    maxLength={60}
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Expédition du musée"
                  />
                </label>
              )}
              <Button
                kind="primary"
                icon="radio"
                disabled={busy}
                onClick={() => enter(true)}
              >
                {selected ? 'Rouvrir le salon' : 'Créer un salon'}
              </Button>
            </section>
            <form
              className="lobby-section"
              onSubmit={(e) => {
                e.preventDefault()
                enter(false)
              }}
            >
              <h3>Rejoindre des amis</h3>
              <label className="lobby-field">
                Code du salon
                <input
                  value={code}
                  onChange={(e) =>
                    setCode(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 6),
                    )
                  }
                  maxLength={6}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="6 caractères"
                />
              </label>
              <Button type="submit" icon="arrow" disabled={busy}>
                Rejoindre le salon
              </Button>
            </form>
            {available.length > 0 && (
              <section className="lobby-section">
                <h3>Salons ouverts</h3>
                <ul className="crew-list">
                  {available.map((room) => (
                    <li key={room.code}>
                      <div>
                        <strong>{room.name}</strong>
                        <small>
                          {room.code} · {room.players}/4 visiteurs
                        </small>
                      </div>
                      <Button
                        disabled={busy || room.players >= 4}
                        onClick={() => enter(false, room.code)}
                      >
                        Rejoindre
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </>
    )
  if (team.status === 'closed')
    return (
      <>
        <Title>Salon déconnecté</Title>
        <p role="alert">{team.message}</p>
        {party.doc && team.state.started && (
          <Button onClick={downloadDocument}>
            Télécharger le document du salon
          </Button>
        )}
        <Button kind="primary" onClick={() => leaveTeam(true)}>
          Retour aux salons
        </Button>
      </>
    )
  if (team.status === 'connecting')
    return (
      <>
        <Title>Connexion au salon</Title>
        <p role="status">
          Établissement de la liaison directe avec{' '}
          {team.hosting ? 'le Grand Hall' : 'l’hôte'}…
        </p>
        <Button onClick={() => leaveTeam(true)}>Annuler</Button>
      </>
    )
  return (
    <>
      <Title>{team.room.name}</Title>
      {!team.launched && <Projection />}
      <div className="team-code">
        <span>CODE DU SALON</span>
        <strong>{team.code}</strong>
      </div>
      {team.hosting && (
        <>
          <label className="lobby-field">
            Lien pour vos amis
            <input
              id="invite-link"
              readOnly
              value={team.invite}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button className="text-btn" onClick={copy}>
            <Icon name="send" size={15} />
            {copied ? 'Lien copié' : 'Copier l’invitation'}
          </button>
        </>
      )}
      <h3>
        Visiteurs connectés <small>{team.players.length} / 4</small>
      </h3>
      <ul className="crew-list">
        {team.players.map((p) => (
          <li key={p.id}>
            <i data-seat={p.id} />
            <div>
              <strong>
                {p.name}
                {p.id === team.id ? ' · vous' : ''}
              </strong>
              <small>
                {team.launched
                  ? eras[p.era].period +
                    ' · ' +
                    (exhibits[p.room]?.name || 'Hall central')
                  : 'Prêt pour le départ'}
              </small>
            </div>
            {p.id === 'h' && <span>Hôte</span>}
          </li>
        ))}
      </ul>
      {team.contributions.length > 0 && (
        <details className="clue">
          <summary>Contributions à l’expédition</summary>
          <ul>
            {team.contributions.map((record) => (
              <li key={record.type + '/' + record.mission}>
                {record.name} ·{' '}
                {['restore', 'quiz'].includes(record.type)
                  ? exhibits[record.mission].name
                  : 'Archive vérifiée · ' + eras[record.mission].period}
              </li>
            ))}
          </ul>
        </details>
      )}
      <button type="button" className="text-btn" onClick={downloadDocument}>
        <Icon name="archive" size={15} /> Télécharger le document du salon
      </button>
      {team.message && <p role="status">{team.message}</p>}
      {!team.launched && (
        <p className="fine">
          {team.hosting
            ? ![2, 4].includes(team.players.length)
              ? 'Le départ se fait en binôme ou à quatre. En attente d’un visiteur.'
              : 'Tout le monde est prêt. Le Conservateur attend votre signal.'
            : 'En attente du départ donné par l’hôte.'}
        </p>
      )}
      <div className="actions">
        {team.launched ? (
          team.assignments?.[team.deviceId] ? (
            <Button kind="primary" icon="play" onClick={close}>
              Reprendre la visite
            </Button>
          ) : (
            <p>Cette expédition est déjà en cours.</p>
          )
        ) : (
          team.hosting && (
            <Button
              kind="primary"
              icon="play"
              disabled={
                ![2, 4].includes(team.players.length) ||
                team.players.some((p) => !p.deviceId)
              }
              onClick={() => party.launch()}
            >
              Commencer le jeu
            </Button>
          )
        )}
        <Button onClick={() => leaveTeam(false)}>
          {team.hosting ? 'Fermer le salon' : 'Quitter le salon'}
        </Button>
      </div>
    </>
  )
}
