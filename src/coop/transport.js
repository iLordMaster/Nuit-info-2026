import { connect } from './museum/p2p.js'
import { grandHall } from './hall.js'

export function connectRoom({
  hosting,
  name,
  code,
  room,
  deviceId,
  getDocument,
  onWelcome,
  onJoin,
  onData,
  onLeave,
  onClosed,
}) {
  if (!crypto.subtle)
    throw new Error('Ouvrez le jeu en HTTPS pour jouer en équipe.')
  const reserved = new Map()
  const cleanup = []
  let retry
  let admission
  const requestId = crypto.randomUUID()
  const seats = new Map()
  const introductions = new Map()
  const peers = new Map()
  let hall, heartbeat
  let network,
    messages,
    handshake,
    info,
    stopped = false
  const timer = setTimeout(
    () =>
      shutdown(
        'Connexion impossible. Vérifiez la connexion aux courtiers MQTT.',
      ),
    45000,
  )

  function shutdown(reason) {
    if (stopped) return
    stopped = true
    clearTimeout(timer)
    clearInterval(heartbeat)
    if (hosting && hall && info)
      hall.doc.getMap('openSessions').delete(info.code)
    clearInterval(retry)
    for (const stop of cleanup) stop()
    for (const reservation of reserved.values()) clearTimeout(reservation.timer)
    if (network) void network.destroy().catch(console.error)
    if (reason) onClosed(reason)
  }
  function match(peerId) {
    const ticket = introductions.get(peerId)
    const seat = seats.get(ticket)
    if (!seat || peers.get(seat.id) === peerId) return
    peers.set(seat.id, peerId)
    for (const reservation of reserved.values())
      if (reservation.id === seat.id) clearTimeout(reservation.timer)
    clearTimeout(timer)
    if (hosting) {
      onJoin(seat.id, seat.name)
      void handshake
        .send({ ticket: info.ticket }, { target: peerId })
        .catch(console.error)
    } else onJoin('h', seat.name)
  }
  function advertise() {
    if (!hosting || !hall || stopped) return
    hall.doc.getMap('openSessions').set(info.code, {
      roomId: info.room.id,
      players: seats.size + 1,
      lastSeen: Date.now(),
    })
  }
  grandHall()
    .then(async (hub) => {
      if (stopped) return
      hall = hub
      const requests = hub.room.makeAction('chronos-join')
      admission = hub.room.makeAction('chronos-admit')
      if (hosting) {
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
        let roomCode
        do {
          roomCode = Array.from(
            crypto.getRandomValues(new Uint8Array(6)),
            (b) => alphabet[b % 32],
          ).join('')
        } while (hub.doc.getMap('openSessions').has(roomCode))
        const invite = new URL(location.href)
        invite.searchParams.set('salon', roomCode)
        await welcome({
          type: 'welcome',
          id: 'h',
          code: roomCode,
          invite: invite.href,
          room,
          ticket: crypto.randomUUID(),
          channel: crypto.randomUUID(),
        })
        if (stopped) return
        function release(peerId) {
          const seat = reserved.get(peerId)
          if (!seat) return
          clearTimeout(seat.timer)
          reserved.delete(peerId)
          seats.delete(seat.ticket)
          advertise()
        }
        cleanup.push(hub.room.onPeerLeave(({ peerId }) => release(peerId)))
        cleanup.push(
          requests.onMessage((msg, { peerId }) => {
            if (
              msg?.code !== roomCode ||
              typeof msg.name !== 'string' ||
              typeof msg.requestId !== 'string'
            )
              return
            let seat = reserved.get(peerId)
            if (seat && seat.requestId !== msg.requestId) release(peerId)
            seat = reserved.get(peerId)
            if (!seat) {
              const id = ['g1', 'g2', 'g3'].find(
                (id) => ![...seats.values()].some((v) => v.id === id),
              )
              if (!id) {
                void admission
                  .send(
                    {
                      requestId: msg.requestId,
                      error: 'Ce salon a déjà quatre joueurs.',
                    },
                    { target: peerId },
                  )
                  .catch(console.error)
                return
              }
              seat = {
                id,
                name: msg.name.slice(0, 24),
                ticket: crypto.randomUUID(),
                requestId: msg.requestId,
              }
              seat.timer = setTimeout(() => release(peerId), 45000)
              seats.set(seat.ticket, seat)
              reserved.set(peerId, seat)
              advertise()
            }
            void admission
              .send(
                {
                  ...info,
                  id: seat.id,
                  ticket: seat.ticket,
                  hostTicket: info.ticket,
                  requestId: msg.requestId,
                },
                { target: peerId },
              )
              .catch(console.error)
          }),
        )
      } else {
        cleanup.push(
          admission.onMessage((msg) => {
            if (info || stopped || msg?.requestId !== requestId) return
            clearInterval(retry)
            if (msg.error) return shutdown(msg.error)
            void welcome(msg)
          }),
        )
        const request = () => {
          if (Object.keys(hub.room.getPeers()).length)
            void requests.send({ code, name, requestId }).catch(console.error)
        }
        retry = setInterval(request, 1000)
        request()
      }
    })
    .catch((error) =>
      shutdown('Connexion au Grand Hall impossible. ' + error.message),
    )
  async function welcome(message) {
    try {
      if (message.type !== 'welcome') return
      info = message
      onWelcome(info)
      const [hub, doc] = await Promise.all([grandHall(), getDocument()])
      if (stopped || !doc) return
      hall = hub
      if (hosting) {
        advertise()
        heartbeat = setInterval(advertise, 15000)
        hub.doc.getMap('roomDirectory').set(info.room.id, info.room)
        clearTimeout(timer)
      } else seats.set(info.hostTicket, { id: 'h', name: 'Hôte' })
      network = connect(info.channel, deviceId, null, doc)
      messages = network.room.makeAction('chronos-game')
      handshake = network.room.makeAction('chronos-seat')
      handshake.onMessage((msg, { peerId }) => {
        introductions.set(peerId, msg.ticket)
        match(peerId)
      })
      messages.onMessage((msg, { peerId }) => {
        for (const [id, peer] of peers) if (peer === peerId) onData(id, msg)
      })
      network.room.onPeerJoin(({ peerId }) => {
        if (!hosting)
          void handshake
            .send({ ticket: info.ticket }, { target: peerId })
            .catch(console.error)
      })
      network.room.onPeerLeave(({ peerId }) => {
        introductions.delete(peerId)
        for (const [id, peer] of peers)
          if (peer === peerId) {
            peers.delete(id)
            if (!hosting)
              return shutdown('La liaison avec l’hôte est interrompue.')
            for (const [who, seat] of reserved)
              if (seat.id === id) {
                clearTimeout(seat.timer)
                reserved.delete(who)
                seats.delete(seat.ticket)
              }
            advertise()
            onLeave(id)
          }
      })
    } catch (error) {
      shutdown('Connexion au musée impossible. ' + error.message)
    }
  }
  return {
    close: () => shutdown(),
    send(id, data) {
      const target = peers.get(id)
      if (!target || stopped) return false
      void messages.send(data, { target }).catch(console.error)
      return true
    },
  }
}
