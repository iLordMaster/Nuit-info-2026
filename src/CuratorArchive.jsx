import React, { useEffect, useState } from 'react'
import { Button, Title, useMuseum } from './museum.jsx'
import copies from './timeVaultOffline.json'

const choices = [
  ['soutient', 'Il soutient cette affirmation.'],
  ['insuffisant', 'Il ne suffit pas pour conclure.'],
  ['contredit', 'Il contredit cette affirmation.'],
]

export default function CuratorArchive({ archiveKey }) {
  const { back, depth, close } = useMuseum()
  const [edition, setEdition] = useState(null)
  const [choice, setChoice] = useState('')
  const [checked, setChecked] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let mounted = true
    const timer = setTimeout(() => controller.abort(), 6500)
    async function load() {
      let edition = { data: copies[archiveKey], local: true }
      try {
        if (location.protocol !== 'file:' && navigator.onLine) {
          const response = await fetch(
            '/api/curator?archive=' + encodeURIComponent(archiveKey),
            { signal: controller.signal },
          )
          if (
            response.ok &&
            response.headers.get('content-type')?.includes('application/json')
          ) {
            const data = await response.json()
            if (
              data.key === archiveKey &&
              choices.some(([id]) => id === data.verdict) &&
              typeof data.fragment === 'string' &&
              typeof data.claim === 'string' &&
              /^https:\/\//.test(data.url)
            )
              edition = { data, local: false }
          }
        }
      } catch {
        /* The museum carries a copy of each archive. */
      } finally {
        clearTimeout(timer)
      }
      if (mounted) setEdition(edition)
    }
    load()
    return () => {
      mounted = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [archiveKey])
  const archive = edition?.data
  return (
    <>
      <small className="archive-credit">
        LE CONSERVATEUR · TIME VAULT 2046
      </small>
      <Title>Info ou intox ?</Title>
      {!archive ? (
        <p role="status">Le Conservateur ouvre les archives…</p>
      ) : (
        <>
          <p>
            « J’ai retrouvé cette affirmation. Que permet de dire le document ?
            »
          </p>
          <blockquote className="archive-claim">{archive.claim}</blockquote>
          <div className="archive-fragment">
            <strong>Fragment du dossier</strong>
            <p>{archive.fragment}</p>
            <small>{archive.publisher}</small>
          </div>
          {!checked ? (
            <form
              className="lesson-form"
              onSubmit={(e) => {
                e.preventDefault()
                if (choice) setChecked(true)
              }}
            >
              <fieldset>
                <legend>Votre lecture du fragment</legend>
                {choices.map(([id, label]) => (
                  <label key={id}>
                    <input
                      type="radio"
                      name="archive-verdict"
                      checked={choice === id}
                      onChange={() => setChoice(id)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              {archive.hint && (
                <details className="clue">
                  <summary>Un indice du Conservateur</summary>
                  <p>{archive.hint}</p>
                </details>
              )}
              <button className="btn primary" disabled={!choice}>
                Comparer avec la source
              </button>
            </form>
          ) : (
            <section className="archive-verdict" role="status">
              <h3>
                {choice === archive.verdict
                  ? 'Vous avez bien lu le fragment.'
                  : 'Regardons la source ensemble.'}
              </h3>
              <strong>
                {choices.find(([id]) => id === archive.verdict)[1]}
              </strong>
              <p>{archive.finding}</p>
              <p>{archive.limit}</p>
              <a href={archive.url} rel="noopener noreferrer" target="_blank">
                Consulter la source originale ↗
              </a>
            </section>
          )}
          <small className="archive-credit">
            {edition.local ? 'Copie embarquée' : 'Archive en ligne'} ·{' '}
            {archive.generated
              ? 'Fragment reformulé par l’IA de TIME VAULT'
              : 'Fiche documentaire de TIME VAULT'}
          </small>
        </>
      )}
      <Button onClick={depth > 1 ? back : close}>Reprendre ma visite</Button>
    </>
  )
}
