import test from 'node:test'
import assert from 'node:assert/strict'
import { applyWorkshop, workshops, pointOf, stageOf } from '../src/workshops.js'
import { fresh, gameReducer, restoreSave } from '../src/progress.js'
import { assignEras } from '../src/discovery.js'

for (const size of [2, 4])
  test(
    'Les ' + size + ' visiteurs doivent effectuer leurs gestes sur place',
    () => {
      const crew = Array.from({ length: size }, (_, i) => ({
        deviceId: 'p' + i,
        name: 'Archiviste ' + i,
      }))
      const assignments = assignEras(crew)
      let state = { ...fresh(), started: true }
      for (const p of crew) {
        const era = assignments[p.deviceId].era
        for (let i = 0; i < 4; i++) {
          const id = era * 4 + i,
            actor = { ...p, era, room: id }
          for (const [step, spec] of workshops[id].entries()) {
            const pos = pointOf(id, step),
              command = { type: 'workshop', id, step, offset: 0 }
            assert.equal(state.ended, false)
            assert.equal(
              applyWorkshop(state, actor, command, { x: 0, z: 0 }, assignments),
              state,
            )
            assert.equal(
              applyWorkshop(
                state,
                { ...actor, room: -1 },
                command,
                pos,
                assignments,
              ),
              state,
            )
            assert.equal(
              applyWorkshop(
                state,
                actor,
                { ...command, step: step + 1 },
                pos,
                assignments,
              ),
              state,
            )
            if (spec.align)
              assert.equal(
                applyWorkshop(
                  state,
                  actor,
                  { ...command, offset: 1 },
                  pos,
                  assignments,
                ),
                state,
              )
            state = applyWorkshop(state, actor, command, pos, assignments)
            assert.equal(stageOf(state, id), step + 1)
            assert.equal(
              stageOf(restoreSave(JSON.stringify(state)), id),
              step + 1,
            )
            assert.equal(
              applyWorkshop(state, actor, command, pos, assignments),
              state,
            )
          }
        }
      }
      assert.equal(state.ended, true)
      assert.equal(state.restored.length, size * 4)
    },
  )
test('Les réponses au questionnaire ne valident plus les ateliers', () => {
  const state = { ...fresh(), started: true, room: 0 }
  assert.equal(
    gameReducer(state, { type: 'quiz', id: 0, answers: [[1], [0]] }),
    state,
  )
})
