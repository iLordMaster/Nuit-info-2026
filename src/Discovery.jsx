import React, { useState } from 'react'
import { Button, Icon, Title, useMuseum } from './museum.jsx'
import { eras, exhibits } from './data.js'
import { exhibitLesson } from './discovery.js'
import { eraArt, exhibitArt } from './visuals.js'
import { nextExhibit } from './visitGuide.js'
import { exhibitArchives } from './timeVaultCatalog.js'

export function Projection() {
  return (
    <section className="projection">
      <div className="beam" aria-hidden="true">
        <i />
        <b />
      </div>
      <div>
        <small>TRANSMISSION EN DIRECT · 2046</small>
        <h3>Le Conservateur · IA du musée</h3>
        <p>
          « Ma projection vacille… Vous allez être séparés dans le temps. Chacun
          trouvera quatre objets. Lisez leurs fiches et répondez aux questions.
          Vos découvertes me permettront de vous réunir. »
        </p>
      </div>
    </section>
  )
}

export function Lesson({ id }) {
  const { state, dispatch, replace, open, goRoom } = useMuseum()
  const [answers, setAnswers] = useState([[], []])
  const [attempted, setAttempted] = useState(false)
  const { description, questions } = exhibitLesson(id)
  const next = nextExhibit(state)
  const done = state.restored.includes(id)
  function matches(q, n) {
    return (
      q.correct.length === answers[n].length &&
      q.correct.every((i) => answers[n].includes(i))
    )
  }
  function submit(e) {
    e.preventDefault()
    setAttempted(true)
    if (questions.every(matches)) dispatch({ type: 'quiz', id, answers })
  }
  return (
    <>
      <div
        className="lesson-art"
        style={{ backgroundImage: 'url(' + exhibitArt(id) + ')' }}
      />
      <Title>{exhibits[id].name}</Title>
      <p>{description}</p>
      {done ? (
        <>
          <p role="status" className="keeper">
            ✓ Découverte partagée avec le musée.
          </p>
          {next !== null && <div className="lesson-next">
            <strong>Prochaine étape</strong>
            <p>Rejoignez la vitrine « {exhibits[next].name} ».</p>
            <Button kind="primary" icon="compass" onClick={() => goRoom(next)}>Me guider vers cet objet</Button>
          </div>}
          {next === null && !state.ended && <p>Vos quatre fiches sont complètes. Consultez la progression de votre équipe en attendant les retrouvailles.</p>}
          <Button onClick={() => replace('discoveries')}>
            Voir mes objets
          </Button>
          {exhibitArchives[id] && (
            <aside className="archive-invite">
              <strong>Une archive du Conservateur</strong>
              <p>{exhibitArchives[id][1]}</p>
              <Button
                icon="archive"
                onClick={() =>
                  open('curatorArchive', { archiveKey: exhibitArchives[id][0] })
                }
              >
                Info ou intox ?
              </Button>
            </aside>
          )}
        </>
      ) : (
        <form className="lesson-form" onSubmit={submit}>
          <p className="quiz-guide" role="status">{attempted && !questions.every(matches)
            ? 'Relisez la description et corrigez les réponses signalées ci-dessous.'
            : answers.every(group => group.length)
              ? 'Vos deux réponses sont renseignées. Appuyez sur « Valider mes réponses ».'
              : 'Lisez la description ci-dessus, puis répondez aux deux questions.'}</p>
          {questions.map((q, n) => (
            <fieldset key={n}>
              <legend>
                {n + 1}. {q.prompt}
              </legend>
              {q.multiple && <small>Plusieurs réponses sont possibles.</small>}
              {q.options.map((label, i) => (
                <label key={i}>
                  <input
                    type={q.multiple ? 'checkbox' : 'radio'}
                    name={'question-' + n}
                    checked={answers[n].includes(i)}
                    onChange={(e) => {
                      const checked = e.target.checked
                      setAnswers((prev) =>
                        prev.map((group, j) =>
                          j !== n
                            ? group
                            : !q.multiple
                              ? [i]
                              : checked
                                ? [...group, i]
                                : group.filter((v) => v !== i),
                        ),
                      )
                    }}
                  />
                  {label}
                </label>
              ))}
              {attempted && (
                <small role="status">
                  {matches(q, n)
                    ? 'Réponse correcte.'
                    : 'Relisez la fiche et modifiez votre réponse.'}
                </small>
              )}
            </fieldset>
          ))}
          <button className="btn primary" type="submit">
            Valider mes réponses
          </button>
        </form>
      )}
    </>
  )
}

export function Discoveries() {
  const { state, goRoom, open } = useMuseum()
  const next = nextExhibit(state)
  return (
    <>
      <Title>{eras[state.era].name}</Title>
      <p>{next === null ? 'Toutes les fiches de votre époque sont complètes.' : 'Suivez la suggestion du Conservateur ou choisissez une autre vitrine.'}</p>
      <div className="discovery-list">
        {exhibits.slice(state.era * 4, state.era * 4 + 4).map((ex, i) => {
          const id = state.era * 4 + i
          return (
            <button
              key={id}
              className={id === next ? 'suggested-exhibit' : undefined}
              onClick={() => {
                goRoom(id)
                open('lesson', { id })
              }}
            >
              <img src={exhibitArt(id)} alt="" />
              <span className="exhibit-route"><strong>{ex.name}</strong><small>{id === next ? 'Prochaine vitrine' : state.restored.includes(id) ? 'Fiche validée' : 'À découvrir'}</small></span>
              <Icon name={state.restored.includes(id) ? 'check' : 'chevron'} />
            </button>
          )
        })}
      </div>
      <Progress />
    </>
  )
}

export function Progress() {
  const { state, team, open } = useMuseum()
  const waiting =
    team &&
    !state.ended &&
    state.restored.filter((i) => Math.floor(i / 4) === state.era).length === 4
  const members = Object.entries(
    team?.assignments || { solo: { name: 'Vous', era: state.era } },
  )
  return (
    <section className="expedition-progress">
      <h3>Le chemin des retrouvailles</h3>
      {members.map(([id, p]) => {
        const count = state.restored.filter(
          (i) => Math.floor(i / 4) === p.era,
        ).length
        return (
          <div key={id}>
            <strong>{p.name}</strong> · {eras[p.era].name}
            <progress
              value={count}
              max="4"
              aria-label={'Objets découverts par ' + p.name}
            />
            <small>{count}/4 objets</small>
          </div>
        )
      })}
      <p>
        {state.restored.filter((i) => Math.floor(i / 4) === state.era)
          .length === 4 && !state.ended
          ? 'Votre époque est complète. Vous retrouverez le groupe dès que chacun aura terminé.'
          : 'Chaque objet découvert vous rapproche du pavillon.'}
      </p>
      {waiting && (
        <Button
          icon="archive"
          onClick={() =>
            open('curatorArchive', {
              archiveKey: ['sante', 'fusion', 'facade', 'essai'][state.era],
            })
          }
        >
          Examiner une archive en attendant
        </Button>
      )}
    </section>
  )
}

export function Reunion() {
  const { team, state, close } = useMuseum()
  return (
    <>
      <div
        className="lesson-art reunion-art"
        style={{ backgroundImage: 'url(' + eraArt(3) + ')' }}
      />
      <small>PAVILLON DES INVENTIONS · 2046</small>
      <Title>De nouveau ensemble</Title>
      <p>
        Le faisceau se stabilise.{' '}
        {team
          ? Object.values(team.assignments || {})
              .map((p) => p.name)
              .join(', ') + '… Tout le monde est de retour au musée.'
          : 'Vous retrouvez le Conservateur au musée.'}
      </p>
      <blockquote>
        « Je cherchais la plus grande réalisation de l’humanité dans mes
        vitrines. Peut-être est-ce tout simplement le fait de construire le
        savoir ensemble. »
      </blockquote>
      <p>Le Conservateur · {state.restored.length} objets découverts</p>
      <Button kind="primary" onClick={close}>
        Se retrouver dans le pavillon
      </Button>
    </>
  )
}
