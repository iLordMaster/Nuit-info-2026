import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  entry,
  newCampaign,
  validPlace,
} from '../src/coop/campaign.js'
import { getEra, relics } from '../src/data.js'

const at = (room) => ({ era: getEra(room), room })
const submit = (state, actor, type, id, era) =>
  advance(state, actor, { type, id, era }, false)

test('Deux archivistes peuvent restaurer ensemble et partager une seule récompense', () => {
  const hall = entry(),
    room = at(0)
  const start = newCampaign()
  assert.equal(submit(start, hall, 'note', 0), start)
  let state = start
  for (const type of ['note', 'repair', 'label', 'restore'])
    state = submit(state, room, type, 0)
  assert.equal(state.points, 500)
  assert.deepEqual(state.restored, [0])
  assert.equal(state.room, -1)
  assert.equal(submit(state, room, 'restore', 0), state)
})

test('Une équipe peut transporter les huit objets et terminer dans quatre époques', () => {
  let state = newCampaign()
  for (const { id, from, to } of relics) {
    state = submit(state, at(from), 'find', id)
    state = submit(state, entry(), 'send', id, getEra(to))
    state = submit(state, { era: getEra(to), room: -1 }, 'receive', id)
    state = submit(state, at(to), 'install', id)
    assert.equal(state.items[id], 'installed')
  }
  for (let id = 0; id < 16; id++)
    for (const type of ['note', 'repair', 'label', 'restore'])
      state = submit(state, at(id), type, id)
  assert.deepEqual(
    state.restored,
    Array.from({ length: 16 }, (_, i) => i),
  )
  assert.equal(state.ended, false)
  for (let era = 0; era < 4; era++)
    state = submit(state, { era, room: -1 }, 'anomaly', undefined, era)
  assert.equal(state.ended, true)
  assert.equal(
    state.log.filter((line) => line === 'La mémoire du musée est restaurée.')
      .length,
    1,
  )
  assert.equal(submit(state, at(15), 'anomaly', undefined, 3), state)
})

test('Les déplacements et commandes privés ne modifient pas la campagne partagée', () => {
  const state = newCampaign()
  for (const type of ['room', 'travel', 'begin', 'reset', 'tick', 'end'])
    assert.equal(submit(state, at(0), type, 0, 0), state)
  assert(!validPlace(0, 8))
  assert(!validPlace(4, -1))
  assert(!validPlace(0, '0'))
  assert.equal(submit(state, at(1), 'symbol', undefined, 0), state)
  assert.equal(submit(state, at(0), 'anomaly', undefined, 2), state)
})
