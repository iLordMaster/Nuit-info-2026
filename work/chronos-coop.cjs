const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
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
async function documentOf(page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    click(page, 'Télécharger le document du salon'),
  ])
  return JSON.parse(await readFile(await download.path(), 'utf8'))
}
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
    assert(await button(host, 'Lancer l’expédition').isDisabled())
    await enter(guest, invite, 'Noé')
    await guest.getByText('Noé · vous', { exact: true }).waitFor()
    await host.getByText('Noé', { exact: true }).waitFor()
    await click(host, 'Lancer l’expédition')
    await Promise.all([host,guest].map(async p=>{
      await p.getByRole('heading',{name:'Pavillon des inventions'}).waitFor()
      const meet=button(p,'Rencontrer le Conservateur')
      if(await meet.isVisible()) await meet.click()
      await click(p,'Commencer la mission')
    }))
    for (const p of [host, guest]) {
      await p
        .getByRole('dialog')
        .getByRole('heading', { name: 'Le Conservateur', exact: true })
        .waitFor()
      await click(p, 'Fermer')
    }
    console.log(
      'Hôte sur localhost et invité sur le lien Wi-Fi, deux canaux ouverts.',
    )
    assert((await host.locator('.game-location .meta').innerText()).includes('2006'))
    assert((await guest.locator('.game-location .meta').innerText()).includes('2017'))
    await click(guest,'Voyager')
    await click(guest,'L’aube numérique · 2006 — 2016')
    await guest.getByRole('heading',{name:'Le Conservateur',exact:true}).waitFor()
    await click(guest,'Fermer')
    if (verify3d) {
      for (const [p, name] of [
        [host, 'Noé'],
        [guest, 'Lina'],
      ]) {
        await p.locator('canvas.ready').waitFor()
        await p.waitForFunction((n) => window.observedVisitors.has(n), name)
      }
      await host.locator('canvas.ready').click({position:{x:100,y:120}})
      await host.waitForFunction(()=>document.pointerLockElement?.tagName==='CANVAS')
      await host.mouse.move(370,220)
      await host.evaluate(()=>document.exitPointerLock())
      await host.getByRole('heading',{name:'Menu de visite'}).waitFor()
      await click(host,'Fermer')
      const pad=await button(guest,'Avancer').boundingBox()
      const touch=await guest.context().newCDPSession(guest)
      const before=await guest.locator('canvas.ready').screenshot()
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pad.x+pad.width/2,y:pad.y+pad.height/2}]})
      await guest.waitForTimeout(500)
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      assert(!before.equals(await guest.locator('canvas.ready').screenshot()))
      assert.deepEqual(errors, [])
      console.log(
        'Deux scènes WebGL, deux marqueurs nominatifs et déplacement tactile reçu par la scène distante.',
      )
      return
    }
    await room(guest, 'Nord Le télescope Kepler')
    await row(guest, 'Ouvrir le tiroir des archives')
    await click(guest, 'Retour à la vitrine')
    await row(guest, 'Fouiller la réserve')
    await click(guest, 'Prendre l’objet')
    await click(guest, 'Examiner une gravure sous le socle')
    await click(guest, 'Fermer')
    await click(host, 'Inventaire')
    await host.getByText('Disque d’observation', { exact: true }).waitFor()
    await click(host, 'Fermer')
    await room(host, 'Nord Le télescope Kepler')
    await row(host, 'Réparer le mécanisme')
    for (const [label, n] of [
      ['Transit A', 2],
      ['Transit B', 5],
      ['Transit C', 8],
    ])
      for (let i = 0; i < n; i++) await click(host, 'Augmenter ' + label)
    await click(host, 'Tester le montage')
    await click(host, 'Fermer')
    await click(guest, 'Examiner la vitrine')
    await row(guest, 'Corriger le cartel')
    await guest.locator('.choices button').nth(1).click()
    await click(guest,'Sceller le cartel')
    await click(guest, 'Restaurer l’exposition')
    await guest
      .getByRole('heading', { name: 'Exposition restaurée', exact: true })
      .waitFor()
    await click(guest, 'Fermer')
    await click(host, 'Journal')
    await host
      .getByText('Exposition restaurée · Le télescope Kepler', { exact: true })
      .waitFor()
    await click(host, 'Fermer')
    await click(host, 'Inventaire')
    await row(host, 'Disque d’observation')
    await click(host, '2017 — 2026')
    await click(host, 'Fermer')
    await click(guest, 'Voyager')
    await click(guest, 'Les nouvelles frontières · 2017 — 2026')
    await guest
      .getByRole('heading', { name: 'Le Conservateur', exact: true })
      .waitFor()
    await click(guest, 'Fermer')
    await click(guest, 'Inventaire')
    await guest
      .locator('.action-row')
      .filter({ hasText: 'Récupérer le colis' })
      .click()
    await click(guest, 'Fermer')
    await room(guest, 'Sud L’ombre de M87*')
    await row(guest, 'Disque d’observation')
    await click(guest, 'Fermer')
    await click(host, 'Journal')
    await host
      .getByText('Objet installé · Disque d’observation', { exact: true })
      .waitFor()
    await click(host, 'Fermer')
    assert.equal(
      await host.locator('.game-location h2').innerText(),
      'Le télescope Kepler',
    )
    assert.equal(
      await guest.locator('.game-location h2').innerText(),
      'L’ombre de M87*',
    )
    console.log(
      'Restauration commune et objet installé dans une autre époque, déplacements indépendants.',
    )
    const late = await player(),
      fourth = await player(true),
      extra = await player()
    for (const [p, name] of [
      [late, 'Aya'],
      [fourth, 'Sami'],
    ]) {
      if (p === fourth) {
        await p.goto(new URL(invite).origin)
        await click(p, 'Jouer en équipe')
        await p.getByLabel('Votre nom').fill(name)
        await p
          .locator('.crew-list li')
          .filter({ hasText: code })
          .getByRole('button', { name: 'Rejoindre', exact: true })
          .click()
      } else await enter(p, invite, name)
      await p
        .getByRole('dialog')
        .getByRole('heading', { name: 'Le Conservateur', exact: true })
        .waitFor()
      await click(p, 'Fermer')
    }
    await click(late, 'Journal')
    await late
      .getByText('Exposition restaurée · Le télescope Kepler', { exact: true })
      .waitFor()
    await enter(extra, invite, 'Cinquième')
    await extra
      .getByText('Ce salon a déjà quatre joueurs.', { exact: true })
      .waitFor()
    await click(guest, 'Équipe · 4/4')
    await click(guest, 'Quitter le salon')
    assert(!(await saved(guest, solo)).started)
    await enter(guest, invite, 'Noé')
    await guest
      .getByRole('dialog')
      .getByRole('heading', { name: 'Le Conservateur', exact: true })
      .waitFor()
    await click(host, 'Équipe · 4/4')
    const persisted = await documentOf(host)
    await click(host, 'Fermer le salon')
    for (const p of [guest, late, fourth])
      await p
        .getByRole('heading', { name: 'Salon déconnecté', exact: true })
        .waitFor()
    assert(!(await saved(host, solo)).started)
    const guestDocument = await documentOf(late)
    assert.equal(guestDocument.roomInfo.room.id, persisted.roomInfo.room.id)
    assert.deepEqual(guestDocument.gameState.items, persisted.gameState.items)
    assert.deepEqual(guestDocument.progress, persisted.progress)
    assert.equal(Object.values(persisted.progress)[0].name, 'Noé')
    const save = persisted.gameState
    assert.equal(save.points, 750)
    assert.deepEqual(save.restored, [0])
    assert(save.notes.includes(0))
    assert.equal(save.symbols.length, 1)
    assert.deepEqual(errors, [])
    await host.reload()
    await click(host, 'Jouer en équipe')
    await host.getByLabel('Sauvegarde d’équipe').selectOption('')
    await host.getByLabel('Nom du salon').fill('Nouvelle équipe')
    await click(host, 'Créer un salon')
    const other = await documentOf(host)
    assert.notEqual(other.roomInfo.room.id, persisted.roomInfo.room.id)
    assert.equal(other.gameState.points, 0)
    assert.deepEqual(other.gameState.restored, [])
    await click(host, 'Fermer le salon')
    await click(host, 'Jouer en équipe')
    await host
      .getByLabel('Sauvegarde d’équipe')
      .selectOption(persisted.roomInfo.room.id)
    await click(host, 'Rouvrir le salon')
    const resumeCode = await host.locator('.team-code strong').innerText()
    await guest.goto(new URL(invite).origin)
    await click(guest, 'Jouer en équipe')
    await guest.getByLabel('Code du salon').fill(resumeCode.toLowerCase())
    await click(guest, 'Rejoindre le salon')
    await host.getByText('Noé', { exact: true }).waitFor()
    await click(host, 'Lancer l’expédition')
    await host
      .getByRole('heading', { name: 'Le Conservateur', exact: true })
      .waitFor()
    await click(host, 'Fermer')
    await click(host, 'Équipe · 2/4')
    await guest
      .getByRole('heading', { name: 'Le Conservateur', exact: true })
      .waitFor()
    await click(guest, 'Fermer')
    await click(guest, 'Journal')
    await guest
      .getByText('Exposition restaurée · Le télescope Kepler', { exact: true })
      .waitFor()
    const resumed = await documentOf(host)
    assert.equal(resumed.gameState.points, save.points)
    assert.equal(resumed.roomInfo.room.id, persisted.roomInfo.room.id)
    assert.deepEqual(resumed.progress, persisted.progress)
    assert.deepEqual(errors, [])
    console.log(
      'Quatre joueurs, salon complet, arrivée tardive, reconnexion par code et reprise de la campagne sauvegardée vérifiés.',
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
