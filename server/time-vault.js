import { archiveCatalog } from '../src/timeVaultCatalog.js'

const base = 'https://info-intox.onrender.com'
const cache = new Map()
const active = new Map()
const lifetime = 60 * 60 * 1000

async function json(path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    signal: AbortSignal.timeout(16000),
  })
  if (!response.ok) throw new Error('Archive indisponible')
  return response.json()
}

async function retrieve(key) {
  const { fiche, claim, source } = archiveCatalog[key]
  const [record, variant] = await Promise.all([
    json('/fiches/' + fiche),
    json('/api/defis/variante', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fiche_id: fiche,
        affirmation_id: claim,
        difficulte: 'debutant',
        scenario: 'mission_archives',
      }),
    }).catch(() => null),
  ])
  const assertion = record.affirmations.find((a) => a.id === claim)
  const evidence = record.sources.find(
    (s) => s.affirmation_id === claim && s.id === source,
  )
  const fragment =
    variant?.affirmation_id === claim && variant.fiche_id === fiche
      ? variant.fragments?.find(
          (f) =>
            f.source_id === evidence?.id &&
            typeof f.formulation === 'string' &&
            f.formulation,
        )
      : null
  // Use the reference record to grade. Generated prose supplies the narrative and hint.
  const verdict = {
    support: 'soutient',
    contradiction: 'contredit',
    insufficient: 'insuffisant',
    context: 'insuffisant',
  }[evidence?.type]
  if (
    record.id !== fiche ||
    !verdict ||
    !assertion?.texte ||
    !evidence.etablit ||
    !evidence.n_etablit_pas ||
    !/^https:\/\//.test(evidence.url)
  )
    throw new Error('Archive incomplète')
  return {
    key,
    claim: assertion.texte,
    fragment: fragment?.formulation || evidence.etablit,
    generated: !!fragment,
    hint: fragment?.indice || '',
    verdict,
    finding: evidence.etablit,
    limit: evidence.n_etablit_pas,
    source: evidence.titre,
    publisher: evidence.editeur,
    url: evidence.url,
  }
}

export async function getArchive(key) {
  if (!Object.hasOwn(archiveCatalog, key)) throw new Error('Archive inconnue')
  const saved = cache.get(key)
  if (saved && Date.now() < saved.expires) return saved.archive
  if (!active.has(key)) {
    active.set(
      key,
      retrieve(key)
        .then((archive) => {
          cache.set(key, {
            archive,
            expires: Date.now() + (archive.generated ? lifetime : 60000),
          })
          return archive
        })
        .finally(() => active.delete(key)),
    )
  }
  return active.get(key)
}
