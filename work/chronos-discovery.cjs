const assert = require('node:assert/strict')
const { chromium } = require(
  process.env.PLAYWRIGHT_PATH ||
    'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1201-1055-0_26.1201.1055.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright',
)
const url = process.env.CHRONOS_URL || 'https://127.0.0.1:5174'
const verify3d = process.argv.includes('--3d')
const button = (p, name) => p.getByRole('button', { name, exact: true })
const click = (p, name) => button(p, name).click()
const row = (p, name) =>
  p
    .locator('dialog .action-row')
    .filter({ has: p.getByText(name, { exact: true }) })
    .click()
const saved = (p, key) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
const solo = 'chronos.musee.solo.v1'
;(async () => {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: verify3d
      ? [
          '--use-angle=swiftshader',
          '--enable-unsafe-swiftshader',
          '--disable-background-timer-throttling',
          '--disable-renderer-backgrounding',
        ]
      : ['--disable-webgl'],
  })
  const pages = [],
    errors = []
  async function player(mobile = false) {
    const p = await browser.newPage({
      ignoreHTTPSErrors: true,
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    })
    p.setDefaultTimeout(verify3d ? 60000 : 15000)
    p.on('pageerror', (e) => errors.push(e.message))
    pages.push(p)
    if (verify3d)
      await p.addInitScript(() => {
        window.observedVisitors = new Set()
        window.receivedPoses = []
        const fillText = CanvasRenderingContext2D.prototype.fillText
        CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
          if (text === 'Lina' || text === 'Noé')
            window.observedVisitors.add(text)
          return fillText.call(this, text, ...args)
        }
        const createChannel = RTCPeerConnection.prototype.createDataChannel
        RTCPeerConnection.prototype.createDataChannel = function (...args) {
          const channel = createChannel.apply(this, args)
          channel.addEventListener('message', ({ data }) => {
            if (typeof data === 'string') {
              const message = JSON.parse(data)
              if (message.type === 'pose') window.receivedPoses.push(message)
            }
          })
          return channel
        }
      })
    return p
  }
  async function enter(p, invite, name) {
    await p.goto(invite)
    await p.getByLabel('Votre nom').fill(name)
    await click(p, 'Rejoindre le salon')
  }
  async function room(p, name) {
    await click(p, 'Plan du musée')
    await click(p, name)
    await click(p, 'Examiner la vitrine')
  }
  try {
    const host = await player(),
      guest = await player(true)
    await host.goto(url)
    await click(host, 'Jouer en équipe')
    await host.getByLabel('Votre nom').fill('Lina')
    await host.getByLabel('Nom du salon').fill('Les Archivistes')
    await click(host, 'Créer un salon')
    const code = await host.locator('.team-code strong').innerText(),
      invite = await host.locator('#invite-link').inputValue()
    assert.equal(new URL(invite).searchParams.get('salon'), code)
    await host.getByText(/Copiez l’invitation ci-dessous/).waitFor()
    assert.equal(await host.getByText(/Télécharger le document du salon/).count(), 0)
    assert.equal(await host.locator('[download]').count(), 0)
    assert(await button(host, 'Commencer le jeu').isDisabled())
    await enter(guest, invite, 'Noé')
    await click(host, 'Commencer le jeu')
    const { exhibitLesson } = await import('../src/discovery.js')
    const { exhibits } = await import('../src/data.js')
    const epochs = []
    for (const p of [host, guest]) {
      await button(p,'Aller à la vitrine').waitFor()
      if (verify3d) await p.locator('canvas.ready').waitFor()
      await p.locator('.toolbar').getByText('Mes quatre objets').click()
      await p.getByText('Prochaine vitrine',{exact:true}).waitFor()
      const first = await p
        .locator('.discovery-list strong')
        .first()
        .innerText()
      const start = exhibits.findIndex((e) => e.name === first)
      epochs.push(start)
      for (let i = 0; i < 4; i++) {
        if (i === 0) {
          await click(p, 'Fermer')
          await click(p, 'Aller à la vitrine')
        }
        await click(p,'Lire la fiche')
        await p.locator('.quiz-guide').getByText(/Lisez la description/).waitFor()
        const questions = exhibitLesson(start + i).questions
        const fields = p.locator('.lesson-form fieldset')
        await click(p, 'Valider mes réponses')
        await p
          .getByText('Relisez la fiche et modifiez votre réponse.')
          .first()
          .waitFor()
        for (const [n, q] of questions.entries()) {
          for (const answer of q.correct)
            await fields.nth(n).locator('input').nth(answer).check()
        }
        await click(p, 'Valider mes réponses')
        if (i === 0) {
          const other = p === host ? guest : host
          const notice = other.locator('.team-alert')
          await notice.getByText(exhibits[start].name, { exact: true }).waitFor()
          assert((await notice.innerText()).includes(p === host ? 'Lina' : 'Noé'))
          assert.equal(await p.locator('.team-alert').getByText(exhibits[start].name, { exact: true }).count(), 0)
        }
        if (p === guest && i === 3) break
        if (i === 1) {
          if (p === guest) await p.route('**/api/curator?*', route => route.fulfill({status:503, body:'{}'}))
          await click(p, 'Info ou intox ?')
          await p.getByText(p === guest ? /Copie embarquée/ : /Archive en ligne/).waitFor()
          await p.getByLabel('Il ne suffit pas pour conclure.').check()
          await click(p, 'Comparer avec la source')
          assert.match(await p.getByRole('link', {name:/Consulter la source/}).getAttribute('href'), /^https:/)
          await click(p, 'Reprendre ma visite')
        }
        if (i < 3) await click(p,'Me guider vers cet objet')
        else await click(p,'Voir mes objets')
      }
      if (p === host) {
        await host.getByText(/Votre époque est complète/).waitFor()
        await click(host, 'Examiner une archive en attendant')
      }
    }
    assert.notEqual(epochs[0], epochs[1])
    for (const p of [host, guest]) {
      await p.getByRole('heading', { name: 'De nouveau ensemble' }).waitFor()
      await click(p, 'Se retrouver dans le pavillon')
      await p
        .getByRole('heading', { name: 'Pavillon des inventions' })
        .waitFor()
    }
    assert.deepEqual(errors, [])
    console.log(
      'Deux époques distinctes, huit objets, seize questions et retrouvailles synchronisées.',
    )
  } catch (err) {
    for (const p of pages.slice(0, 3))
      console.error((await p.locator('body').innerText()).slice(-850))
    console.error(errors)
    throw err
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
