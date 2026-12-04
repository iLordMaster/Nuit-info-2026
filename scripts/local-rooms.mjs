import { randomInt, randomUUID } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import Aedes from 'aedes'
import { createWebSocketStream, WebSocket, WebSocketServer } from 'ws'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const path = '/__chronos/rooms'
const maxPlayers = 4

function inviteUrl(request, code) {
  const url = new URL(request.headers.origin)
  if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    const interfaces = Object.entries(networkInterfaces()).sort(
      ([a], [b]) =>
        Number(/wi-fi|wlan|wireless/i.test(b)) -
        Number(/wi-fi|wlan|wireless/i.test(a)),
    )
    const lan = interfaces
      .flatMap(([, entries]) => entries || [])
      .find(
        (ip) =>
          ip.family === 'IPv4' &&
          !ip.internal &&
          !ip.address.startsWith('169.254.'),
      )
    if (lan) url.hostname = lan.address
  }
  url.searchParams.set('salon', code)
  return url.href
}

// The rendezvous only introduces peers and passes ICE/SDP. Campaign data travels on RTC.
function attach(http) {
  if (!http) return
  const rooms = new Map()
  const hall = 'chronos-grand-hall'
  const broker = Aedes()
  const mqtt = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 })
  mqtt.on('connection', (ws) => broker.handle(createWebSocketStream(ws)))
  function directory(req, res, next) {
    if (req.method === 'GET' && req.url === '/__chronos/hall') {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify({ hall }))
    }
    if (req.method !== 'GET' || req.url !== path) return next()
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    res.end(
      JSON.stringify(
        [...rooms.values()].map(({ code, info, peers }) => ({
          code,
          name: info.name,
          players: peers.size,
        })),
      ),
    )
  }
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 })
  function send(ws, data) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data))
  }
  function upgrade(req, socket, head) {
    const endpoint = req.url?.split('?')[0]
    if (endpoint !== path && endpoint !== '/__chronos/mqtt') return
    let origin
    try {
      origin = new URL(req.headers.origin)
    } catch {
      socket.destroy()
      return
    }
    if (
      origin.host !== req.headers.host ||
      !['http:', 'https:'].includes(origin.protocol)
    ) {
      socket.destroy()
      return
    }
    const handler = endpoint === path ? wss : mqtt
    handler.handleUpgrade(req, socket, head, (ws) =>
      handler.emit('connection', ws, req),
    )
  }
  wss.on('connection', (ws, req) => {
    let room, id
    ws.alive = true
    ws.on('pong', () => {
      ws.alive = true
    })
    ws.on('error', () => ws.terminate())
    const handshake = setTimeout(() => {
      if (!room) ws.close()
    }, 15000)
    const reject = (message) => {
      send(ws, { type: 'error', message })
      ws.close()
    }
    ws.on('message', (raw) => {
      let m
      try {
        m = JSON.parse(raw)
      } catch {
        return reject('Message de connexion illisible.')
      }
      if (!m || typeof m !== 'object') return
      if (!room) {
        if (!['host', 'join'].includes(m.type))
          return reject('Demande de salon invalide.')
        const name =
          typeof m.name === 'string' ? m.name.trim().slice(0, 24) : ''
        if (!name) return reject('Indiquez un nom de visiteur.')
        if (m.type === 'host') {
          const info = m.room
          if (
            !info ||
            typeof info.id !== 'string' ||
            !/^[a-f0-9]{32}$/.test(info.id) ||
            typeof info.ownerId !== 'string' ||
            !/^[a-f0-9]{32}$/.test(info.ownerId) ||
            typeof info.name !== 'string' ||
            !info.name.trim() ||
            info.name.length > 60 ||
            !Number.isFinite(info.createdAt)
          )
            return reject('Informations du salon invalides.')
          if ([...rooms.values()].some((room) => room.info.id === info.id))
            return reject('Ce salon est déjà ouvert.')
          if (rooms.size >= 128) return reject('Tous les salons sont occupés.')
          let code
          do {
            code = Array.from(
              { length: 6 },
              () => alphabet[randomInt(alphabet.length)],
            ).join('')
          } while (rooms.has(code))
          room = { code, info, peers: new Map() }
          rooms.set(code, room)
          id = 'h'
        } else {
          const found = rooms.get(m.code)
          if (!found)
            return reject(
              'Salon introuvable. Vérifiez le code et l’adresse du jeu.',
            )
          if (found.peers.size >= maxPlayers)
            return reject('Ce salon a déjà quatre joueurs.')
          room = found
          id = ['g1', 'g2', 'g3'].find((v) => !room.peers.has(v))
        }
        clearTimeout(handshake)
        ws.ticket = randomUUID()
        ws.visitorName = name
        room.peers.set(id, ws)
        send(ws, {
          type: 'welcome',
          id,
          code: room.code,
          room: room.info,
          ticket: ws.ticket,
          hostTicket: room.peers.get('h').ticket,
          invite: inviteUrl(req, room.code),
        })
        if (id !== 'h')
          send(room.peers.get('h'), {
            type: 'join',
            id,
            name,
            ticket: ws.ticket,
          })
      }
    })
    ws.on('close', () => {
      clearTimeout(handshake)
      if (!room || room.peers.get(id) !== ws) return
      room.peers.delete(id)
      if (id === 'h') {
        rooms.delete(room.code)
        for (const guest of room.peers.values()) {
          send(guest, { type: 'closed' })
          guest.close()
        }
      } else if (room.peers.has('h'))
        send(room.peers.get('h'), { type: 'leave', id })
    })
  })
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) {
        ws.terminate()
        continue
      }
      ws.alive = false
      ws.ping()
    }
  }, 15000)
  heartbeat.unref()
  http.on('upgrade', upgrade)
  http.once('close', () => {
    clearInterval(heartbeat)
    http.off('upgrade', upgrade)
    for (const ws of wss.clients) ws.terminate()
    wss.close()
    for (const ws of mqtt.clients) ws.terminate()
    mqtt.close()
    broker.close()
  })
  return directory
}
export function localRooms() {
  return {
    name: 'chronos-local-rooms',
    configureServer(server) {
      const directory = attach(server.httpServer)
      if (directory) server.middlewares.use(directory)
    },
    configurePreviewServer(server) {
      const directory = attach(server.httpServer)
      if (directory) server.middlewares.use(directory)
    },
  }
}
