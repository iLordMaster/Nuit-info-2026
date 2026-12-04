import test from 'node:test'
import assert from 'node:assert/strict'
import { assignEras, exhibitLesson, submitLesson } from '../src/discovery.js'
import { fresh } from '../src/progress.js'

for (const size of [2, 4]) {
  test(
    'Retrouvailles après la dernière fiche pour ' + size + ' visiteurs',
    () => {
      const crew = Array.from({ length: size }, (_, i) => ({
        deviceId: String(i),
        name: 'Visiteur ' + i,
      }))
      const assignments = assignEras(crew)
      assert.equal(
        new Set(Object.values(assignments).map((p) => p.era)).size,
        size,
      )
      let state = fresh()
      for (const member of crew) {
        const actor = { ...member, era: assignments[member.deviceId].era }
        for (let index = 0; index < 4; index++) {
          const id = actor.era * 4 + index
          const action = {
            id,
            answers: exhibitLesson(id).questions.map((q) => q.correct),
          }
          assert.equal(state.ended, false)
          assert.equal(
            submitLesson(state, actor, { id, answers: [[], []] }, assignments),
            state,
          )
          assert.equal(
            submitLesson(
              state,
              { ...actor, era: (actor.era + 1) % 4 },
              action,
              assignments,
            ),
            state,
          )
          state = submitLesson(state, actor, action, assignments)
          assert.equal(submitLesson(state, actor, action, assignments), state)
        }
      }
      assert.equal(state.restored.length, size * 4)
      assert.equal(state.ended, true)
    },
  )
}
