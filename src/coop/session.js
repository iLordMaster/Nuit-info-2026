import { assignEras, submitLesson } from '../discovery.js'
import { fresh } from '../progress.js'
import { advance, entry, validPlace, newCampaign } from './campaign.js'
import { connectRoom } from './transport.js'
import {
  createRoom,
  getDeviceId,
  openRoomDocument,
  rememberRoom,
} from './rooms.js'

function validPose(p) {
  return (
    p &&
    [p.x, p.z, p.yaw].every(Number.isFinite) &&
    Math.abs(p.x) <= 30 &&
    Math.abs(p.z) <= 30
  )
}

// Adapted from D-branchez-le-serveur-/src/p2p.ts: send local Yjs updates,
// tag remote applications, exchange state vectors on join and periodically catch up.
// The host is the sole writer of scored actions, so simultaneous solves award once.
export class MissionRoom {
  static async connect(options) {
    const deviceId = getDeviceId()
    const room = options.hosting
      ? options.savedRoom || createRoom(options.roomName, deviceId)
      : null
    const doc = room ? await openRoomDocument(room.id) : null
    return new MissionRoom({ ...options, deviceId, room, doc })
  }
  constructor({ hosting, name, code, resume, easy, deviceId, room, doc }) {
    this.hosting = hosting
    this.name = name
    this.easy = easy
    this.deviceId = deviceId
    this.room = room
    this.id = hosting ? 'h' : ''
    this.code = code || ''
    this.invite = ''
    this.status = 'connecting'
    this.message = ''
    this.place = entry()
    this.launched = false
    this.roster = new Map()
    this.poses = new Map()
    this.listeners = new Set()
    this.seq = 0
    this.seen = new Map()
    this.lastSave = 0
    this.lastPose = 0
    this.destroyed = false
    this.shared = hosting ? resume || newCampaign() : fresh()
    if (hosting) {
      this.attachDocument(doc)
      this.roster.set('h', { id: 'h', name, deviceId, ...entry() })
    }
    this.subscribe = (fn) => {
      this.listeners.add(fn)
      return () => this.listeners.delete(fn)
    }
    this.getSnapshot = () => this.view
    this.update()
    try {
      this.net = connectRoom({
        hosting,
        getDocument: async () => {
          await this.loading
          return this.doc
        },
        deviceId,
        name,
        code,
        room,
        onWelcome: ({ id, code, invite, room }) => {
          this.id = id
          this.code = code
          this.invite = invite
          this.room = room
          if (!hosting) {
            this.loading = openRoomDocument(room.id)
              .then((saved) => {
                if (this.destroyed || this.status === 'closed') saved.destroy()
                else this.attachDocument(saved)
              })
              .catch((error) => this.disconnect(error.message))
          }
          if (hosting) {
            this.status = 'ready'
            this.doc.transact(() => {
              this.meta.set('launched', false)
              this.rememberPlayer(this.roster.get('h'))
            })
            this.save()
          }
          this.update()
        },
        onJoin: (id, name) => this.joined(id, name),
        onLeave: (id) => {
          this.roster.delete(id)
          this.poses.delete(id)
          this.seen.delete(id)
          if (this.hosting && !this.destroyed) this.sendRoster()
        },
        onData: (id, data) => this.receive(id, data),
        onClosed: (msg) => this.disconnect(msg),
        onNotice: (msg) => {
          this.message = msg
          this.update()
        },
      })
    } catch (error) {
      this.doc?.destroy()
      throw error
    }
  }
  attachDocument(doc) {
    this.doc = doc
    this.mission = doc.getMap('gameState')
    this.meta = doc.getMap('roomInfo')
    this.players = doc.getMap('players')
    this.progress = doc.getMap('progress')
    if (this.hosting && !this.mission.has('version')) {
      doc.transact(() => {
        for (const [key, value] of Object.entries(this.shared))
          this.mission.set(key, value)
        this.meta.set('room', this.room)
        this.meta.set('easy', this.easy)
      })
    }
    this.readDocument()
    doc.on('update', (bytes, origin) => {
      this.readDocument()
      this.update()
    })
  }
  readDocument() {
    this.shared = { ...fresh(), ...this.mission.toJSON() }
    this.easy = this.meta.get('easy') === true
    this.launched = this.meta.get('launched') === true
  }
  rememberPlayer(player) {
    if (!player.deviceId) return
    const { deviceId, name, era, room } = player
    this.players.set(deviceId, { name, era, room })
  }
  disconnect(message) {
    this.save()
    this.status = 'closed'
    this.net?.close()
    this.message = message
    clearInterval(this.clock)
    clearInterval(this.resync)
    this.update()
  }
  update() {
    this.view = {
      assignments: this.meta?.get('assignments'),
      deviceId: this.deviceId,
      hosting: this.hosting,
      id: this.id,
      code: this.code,
      invite: this.invite,
      room: this.room,
      status: this.status,
      message: this.message,
      easy: this.easy,
      launched: this.launched,
      players: [...this.roster.values()],
      state: { ...this.shared, ...this.place },
      contributions: this.progress ? [...this.progress.values()] : [],
    }
    for (const fn of this.listeners) fn()
  }
  broadcast(data, except) {
    for (const id of this.roster.keys())
      if (id !== 'h' && id !== except) this.net?.send(id, data)
  }
  sendRoster() {
    this.broadcast(
      JSON.stringify({ type: 'members', players: [...this.roster.values()] }),
    )
    this.update()
  }
  joined(id, name) {
    if (this.hosting) {
      this.roster.set(id, { id, name, ...entry() })
    } else
      void this.loading?.then(() => {
        if (!this.doc || this.status === 'closed' || this.destroyed) return
        this.net.send(
          'h',
          JSON.stringify({ type: 'hello', deviceId: this.deviceId }),
        )
      })
  }
  receive(id, data) {
    if (this.destroyed || this.status === 'closed' || !this.doc) return
    if (typeof data !== 'string' || data.length > 4096) return
    let m
    try {
      m = JSON.parse(data)
    } catch {
      return
    }
    if (!m || typeof m !== 'object') return
    if (
      this.hosting &&
      m.type === 'hello' &&
      /^[a-f0-9]{32}$/.test(m.deviceId)
    ) {
      const player = this.roster.get(id)
      if (player && !player.deviceId) {
        player.deviceId = m.deviceId
        this.rememberPlayer(player)
        this.sendRoster()
      }
      return
    }
    if (
      !this.hosting &&
      id === 'h' &&
      m.type === 'members' &&
      Array.isArray(m.players)
    ) {
      if (
        m.players.length > 4 ||
        !m.players.every(
          (p) =>
            p &&
            ['h', 'g1', 'g2', 'g3'].includes(p.id) &&
            typeof p.name === 'string' &&
            validPlace(p.era, p.room),
        )
      )
        return
      this.roster = new Map(m.players.map((p) => [p.id, p]))
      for (const key of this.poses.keys())
        if (!this.roster.has(key)) this.poses.delete(key)
      this.status = 'ready'
      this.update()
      return
    }
    if (m.type === 'pose' && validPose(m) && validPlace(m.era, m.room)) {
      const who = this.hosting ? id : m.id
      if (!this.roster.has(who) || who === this.id) return
      const p = { x: m.x, z: m.z, yaw: m.yaw, era: m.era, room: m.room }
      this.poses.set(who, p)
      if (this.hosting)
        this.broadcast(JSON.stringify({ type: 'pose', id: who, ...p }), id)
      return
    }
    if (!this.hosting || !this.roster.has(id) || !this.launched) return
    if (m.type === 'place' && validPlace(m.era, m.room)) {
      this.roster.set(id, { ...this.roster.get(id), era: m.era, room: m.room })
      this.rememberPlayer(this.roster.get(id))
      this.sendRoster()
    } else if (
      m.type === 'action' &&
      Number.isSafeInteger(m.seq) &&
      m.seq > (this.seen.get(id) || 0)
    ) {
      this.seen.set(id, m.seq)
      this.apply(id, m.action)
    }
  }
  publish(next) {
    if (next === this.shared) return
    const prev = this.shared
    this.shared = next
    this.doc.transact(() => {
      for (const [key, value] of Object.entries(next))
        if (value !== prev[key]) this.mission.set(key, value)
    })
  }
  save() {
    if (!this.hosting || this.status !== 'ready') return
    try {
      rememberRoom(this.room, this.shared)
      this.lastSave = Date.now()
    } catch {
      this.message = 'Sauvegarde locale indisponible sur cet appareil.'
    }
  }
  exportDocument() {
    return {
      roomInfo: this.meta.toJSON(),
      gameState: this.mission.toJSON(),
      players: this.players.toJSON(),
      progress: this.progress.toJSON(),
    }
  }
  launch() {
    if (
      !this.hosting ||
      this.status !== 'ready' ||
      this.launched ||
      ![2, 4].includes(this.roster.size)
    )
      return
    const members = [...this.roster.values()]
    if (members.some((p) => !p.deviceId)) return
    const assignments = this.meta.get('assignments')
    if (assignments && members.some((p) => !assignments[p.deviceId])) {
      this.message =
        'Cette expédition appartient aux visiteurs du départ. Créez un nouveau salon pour une autre équipe.'
      this.update()
      return
    }
    this.doc.transact(() => {
      if (!assignments) {
        this.publish(newCampaign())
        this.meta.set('assignments', assignEras(members))
      }
      this.meta.set('launched', true)
    })
    this.save()
    let last = performance.now()
    this.clock = setInterval(() => {
      const now = performance.now(),
        dt = (now - last) / 1000
      last = now
      if (this.shared.ended) return
      this.publish({ ...this.shared, elapsed: this.shared.elapsed + dt })
      if (Date.now() - this.lastSave > 5000) this.save()
    }, 1000)
  }
  apply(id, action) {
    const player = this.roster.get(id)
    const previous = this.shared
    const assignments = this.meta.get('assignments')
    const next = assignments
      ? action?.type === 'quiz'
        ? submitLesson(previous, player, action, assignments)
        : previous
      : advance(previous, player, action, this.easy)
    if (next !== this.shared) {
      this.doc.transact(() => {
        const completed =
          next.restored.length > previous.restored.length ||
          next.anomalies.length > previous.anomalies.length
        if (completed && player.deviceId) {
          const mission = ['restore', 'quiz'].includes(action.type)
            ? action.id
            : action.era
          this.progress.set(action.type + '/' + mission, {
            type: action.type,
            mission,
            deviceId: player.deviceId,
            name: player.name,
            ts: Date.now(),
          })
        }
        this.publish(next)
      })
      this.save()
    }
  }
  dispatch(action) {
    if (this.status !== 'ready' || !this.launched) return
    if (
      action.type === 'travel' ||
      action.type === 'room' ||
      action.type === 'begin'
    ) {
      const place =
        action.type === 'room'
          ? { ...this.place, room: action.id }
          : { era: action.era ?? 0, room: -1 }
      if (!validPlace(place.era, place.room)) return
      this.place = place
      this.poses.delete(this.id)
      this.roster.set(this.id, {
        id: this.id,
        name: this.name,
        deviceId: this.deviceId,
        ...place,
      })
      if (this.hosting) {
        this.rememberPlayer(this.roster.get(this.id))
        this.sendRoster()
      } else {
        this.net.send('h', JSON.stringify({ type: 'place', ...place }))
        this.update()
      }
    } else if (this.hosting) this.apply('h', action)
    else
      this.net.send(
        'h',
        JSON.stringify({ type: 'action', seq: ++this.seq, action }),
      )
  }
  pose(x, z, yaw, force = false) {
    const now = performance.now()
    if (
      !this.launched ||
      this.status !== 'ready' ||
      (!force && now - this.lastPose < 140)
    )
      return
    const old = this.poses.get(this.id)
    if (
      !force &&
      old &&
      Math.abs(x - old.x) + Math.abs(z - old.z) + Math.abs(yaw - old.yaw) <
        0.025 &&
      now - this.lastPose < 2000
    )
      return
    this.lastPose = now
    const p = { x, z, yaw, ...this.place }
    this.poses.set(this.id, p)
    const message = JSON.stringify({ type: 'pose', id: this.id, ...p })
    if (this.hosting) this.broadcast(message)
    else this.net.send('h', message)
  }
  close() {
    if (this.destroyed) return
    this.destroyed = true
    this.save()
    clearInterval(this.clock)
    clearInterval(this.resync)
    this.net?.close()
    this.doc?.destroy()
    this.listeners.clear()
  }
}
