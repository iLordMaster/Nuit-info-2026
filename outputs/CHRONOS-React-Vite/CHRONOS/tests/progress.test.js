import test from 'node:test'
import assert from 'node:assert/strict'
import {
  gameReducer as reduce,
  fresh,
  restoreSave,
  museumComplete,
  score,
} from '../src/progress.js'
import { exhibits, getEra, relics } from '../src/data.js'
test('Les huit échanges restent récupérables, sans duplication, après une sauvegarde', () => {
  let s = fresh()
  for (const a of relics) {
    s = reduce(s, { type: 'travel', era: getEra(a.from) })
    s = reduce(s, { type: 'room', id: a.from })
    s = reduce(s, { type: 'find', id: a.id })
    assert.equal(s.items[a.id], 'carried')
    assert.deepEqual(
      reduce(s, { type: 'send', id: a.id, era: (getEra(a.to) + 1) % 4 }),
      s,
    )
    s = reduce(s, { type: 'send', id: a.id, era: getEra(a.to) })
    assert.deepEqual(
      reduce(s, { type: 'send', id: a.id, era: getEra(a.to) }),
      s,
    )
    s = restoreSave(JSON.stringify(s))
    s = reduce(s, { type: 'travel', era: getEra(a.to) })
    s = reduce(s, { type: 'receive', id: a.id })
    s = reduce(s, { type: 'room', id: a.to })
    s = reduce(s, { type: 'install', id: a.id })
    assert.equal(s.items[a.id], 'installed')
    assert.deepEqual(reduce(s, { type: 'install', id: a.id }), s)
  }
  assert.equal(s.points, 1600)
  for (let id = 0; id < exhibits.length; id++) {
    for (const type of ['note', 'repair', 'label', 'restore'])
      s = reduce(s, { type, id })
    assert.deepEqual(reduce(s, { type: 'restore', id }), s)
  }
  assert.equal(s.restored.length, 16)
  assert.equal(reduce(s, { type: 'end' }).ended, false)
  for (let era = 0; era < 4; era++) {
    s = reduce(s, { type: 'anomaly', era })
    assert(museumComplete(s, era))
  }
  s = reduce(s, { type: 'end' })
  assert(s.ended)
  assert.equal(score(s), 16200)
  assert.deepEqual(reduce(s, { type: 'end' }), s)
})
test('Un objet absent bloque la vitrine et reste accessible dans sa réserve', () => {
  let s = fresh()
  for (const type of ['note', 'repair', 'label', 'restore'])
    s = reduce(s, { type, id: 7 })
  assert.deepEqual(s.restored, [])
  assert.deepEqual(reduce(s, { type: 'receive', id: 'disque' }), s)
})
test('Le chronomètre respecte le début et la fin de mission', () => {
  let s = reduce(fresh(), { type: 'tick', seconds: 2 })
  assert.equal(s.elapsed, 0)
  s = reduce(s, { type: 'begin' })
  s = reduce(s, { type: 'tick', seconds: 7 })
  assert.equal(s.elapsed, 7)
  assert.equal(
    reduce({ ...s, ended: true }, { type: 'tick', seconds: 400 }).elapsed,
    7,
  )
})
test('Une sauvegarde illisible et des listes endommagées restent jouables', () => {
  assert.deepEqual(restoreSave('{'), fresh())
  const s = restoreSave(
    JSON.stringify({
      ...fresh(),
      era: 99,
      room: 90,
      log: [null, 1, 'Départ'],
      restored: [0, 0, 16, 'a'],
      symbols: [2, 8],
    }),
  )
  assert.deepEqual(s.restored, [0])
  assert.equal(s.era, 0)
  assert.equal(s.room, -1)
  assert.deepEqual(s.log, ['Départ'])
})
test('La difficulté découverte et les récompenses facultatives conservent leur score', () => {
  let s = { ...fresh(), points: 50 }
  s = reduce(s, { type: 'error', easy: true })
  assert.equal(s.points, 50)
  s = reduce(s, { type: 'error' })
  assert.equal(s.points, 40)
  for (let era = 0; era < 4; era++) s = reduce(s, { type: 'symbol', era })
  s = reduce(s, { type: 'secret' })
  assert.equal(s.points, 390)
  assert.deepEqual(reduce(s, { type: 'secret' }), s)
})
