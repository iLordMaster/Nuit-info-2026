import { IndexeddbPersistence } from 'y-indexeddb'
import * as Y from 'yjs'

const deviceKey = 'chronos.peerId'
const indexPrefix = 'chronos.room.index.'
export const RESYNC_EVERY_MS = 30_000

// JavaScript port of the room identity and persistence logic in
// D-branchez-le-serveur-/src/rooms.ts and src/p2p.ts.
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

export function getDeviceId() {
  const saved = localStorage.getItem(deviceKey)
  if (saved) return saved
  const id = newId()
  localStorage.setItem(deviceKey, id)
  return id
}

export function createRoom(name, ownerId) {
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > 60)
    throw new Error('Le nom du salon doit contenir entre 1 et 60 caractères.')
  return { id: newId(), name: trimmed, createdAt: Date.now(), ownerId }
}

export function isRoomInfo(room) {
  return (
    !!room &&
    /^[a-f0-9]{32}$/.test(room.id) &&
    typeof room.name === 'string' &&
    room.name.trim().length > 0 &&
    room.name.length <= 60 &&
    Number.isFinite(room.createdAt) &&
    /^[a-f0-9]{32}$/.test(room.ownerId)
  )
}

export function savedRooms() {
  const entries = []
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(indexPrefix)) continue
      try {
        const entry = JSON.parse(localStorage.getItem(key))
        if (isRoomInfo(entry.room)) entries.push(entry)
      } catch {}
    }
  } catch {}
  return entries.sort((a, b) => b.updatedAt - a.updatedAt)
}

export function rememberRoom(room, state) {
  localStorage.setItem(
    indexPrefix + room.id,
    JSON.stringify({
      room,
      restored: state.restored.length,
      ended: state.ended,
      updatedAt: Date.now(),
    }),
  )
}

export async function openRoomDocument(roomId) {
  const doc = new Y.Doc({ guid: roomId })
  const persistence = new IndexeddbPersistence('chronos-room-' + roomId, doc)
  let timeout
  try {
    await Promise.race([
      persistence.whenSynced,
      new Promise((_, reject) => {
        timeout = setTimeout(
          () =>
            reject(
              new Error(
                'La sauvegarde du salon est inaccessible sur cet appareil.',
              ),
            ),
          7000,
        )
      }),
    ])
    doc.persistence = persistence
    return doc
  } catch (error) {
    doc.destroy()
    throw error
  } finally {
    clearTimeout(timeout)
  }
}
