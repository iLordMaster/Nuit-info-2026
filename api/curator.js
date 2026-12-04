import { getArchive } from '../server/time-vault.js'
import { archiveCatalog } from '../src/timeVaultCatalog.js'

export default async function curator(req, res) {
  const key = new URL(req.url, 'http://localhost').searchParams.get('archive')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (req.method !== 'GET' || !Object.hasOwn(archiveCatalog, key)) {
    res.statusCode = req.method === 'GET' ? 404 : 405
    return res.end('{}')
  }
  try {
    const archive = await getArchive(key)
    res.setHeader(
      'Cache-Control',
      archive.generated ? 'public, max-age=3600' : 'public, max-age=60',
    )
    res.end(JSON.stringify(archive))
  } catch {
    res.statusCode = 503
    res.end('{}')
  }
}
