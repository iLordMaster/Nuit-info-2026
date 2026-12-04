import { build } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({
  root,
  logLevel: 'warn',
  publicDir: false,
  plugins: [
    {
      name: 'portable-solo',
      enforce: 'pre',
      resolveId(id) {
        if (id === './coop/session.js' || id === './hall.js')
          return '\0portable-network'
      },
      load(id) {
        if (id === '\0portable-network')
          return 'export const MissionRoom = null; export const grandHall = null;'
      },
    },
  ],
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: () => true,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const assets = bundle.output
const js = assets.find((o) => o.type === 'chunk' && o.isEntry)
const css = assets.find(
  (o) => o.type === 'asset' && o.fileName.endsWith('.css'),
)
let html = assets.find((o) => o.fileName === 'index.html').source
let code = js.code
for (const file of assets.filter(
  (f) => f.type === 'asset' && f.fileName.endsWith('.svg'),
)) {
  const data =
    'data:image/svg+xml;base64,' + Buffer.from(file.source).toString('base64')
  html = html.replaceAll('./' + file.fileName, data)
  code = code.replaceAll(
    '"' + path.basename(file.fileName) + '"',
    '"' + data + '"',
  )
}
html = html
  .replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/g, '')
  .replace(
    /<link\b[^>]*\brel="(?:stylesheet|modulepreload|preload)"[^>]*>/g,
    '',
  )
  .replace('</head>', () => '<style>' + css.source + '</style></head>')
  .replace(
    '</body>',
    () =>
      '<script type="module">' +
      code.replace(/<\/script/gi, '<\\/script') +
      '</script></body>',
  )
const dir = path.join(root, 'outputs')
await mkdir(dir, { recursive: true })
await writeFile(path.join(dir, 'Jouer-CHRONOS.html'), html)
console.log('Édition autonome créée · outputs/Jouer-CHRONOS.html')
