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
    assert.equal(
      await host.getByText(/Télécharger le document du salon/).count(),
      0,
    )
    assert.equal(await host.locator('[download]').count(), 0)
    assert(await button(host, 'Commencer le jeu').isDisabled())
    await enter(guest, invite, 'Noé')
    await click(host, 'Commencer le jeu')
    for (const page of [host, guest]) {
      await page.getByRole('heading', { name: 'L’appel du Conservateur' }).waitFor()
      await click(page, 'Mettre la cinématique en pause')
      const voices = []
      for (let i = 0; i < 2; i++) {
        await click(page, 'Suite')
        voices.push(await page.locator('.cinema-caption strong').innerText())
      }
      assert.deepEqual(voices.sort(), ['Lina', 'Noé'])
      await click(page, 'Suite')
      assert.equal(await page.locator('.cinema-routes li').count(), 2)
      const name = page === host ? 'Lina' : 'Noé'
      const route = await page.locator('.cinema-routes li').filter({ hasText: name }).innerText()
      await click(page, 'Suite')
      const period = await page.locator('.cinema-caption strong').innerText()
      assert(route.includes(period))
      await click(page, 'Passer la cinématique')
      await page.locator('.game-location .meta').filter({ hasText: period }).waitFor()
    }
    const { workshops, pointOf } = await import('../src/workshops.js')
    for (const page of [host, guest]) {
      await page
        .locator(
          verify3d ? 'canvas.ready:not(.walking-plan)' : 'canvas.walking-plan',
        )
        .waitFor()
      await page.evaluate(async () => {
        const resource = performance
          .getEntriesByType('resource')
          .find((r) =>
            new URL(r.name).pathname.endsWith('/src/coop/session.js'),
          )
        const { MissionRoom } = await import(resource.name)
        const original = MissionRoom.prototype.pose
        MissionRoom.prototype.pose = function (x, z, yaw, ...args) {
          window.observedPose = { x, z, yaw, era: this.place.era }
          return original.call(this, x, z, yaw, ...args)
        }
      })
      await page.waitForFunction(() => !!window.observedPose)
      assert(await button(page, 'Approchez-vous de la pièce').isDisabled())
      await click(page, 'Mes quatre objets')
      assert.equal(await page.locator('.mission-list button').count(), 0)
      await click(page, 'Retour à la galerie')
    }
    async function walk(page, x, z) {
      await page.evaluate(
        ([tx, tz]) =>
          new Promise((resolve, reject) => {
            const canvas = document.querySelector('canvas.ready'),
              keys = new Set(),
              start = performance.now()
            const set = (k, on) => {
              if (keys.has(k) === on) return
              canvas.dispatchEvent(
                new KeyboardEvent(on ? 'keydown' : 'keyup', {
                  code: k,
                  bubbles: true,
                }),
              )
              on ? keys.add(k) : keys.delete(k)
            }
            function frame() {
              const { x, z, yaw } = window.observedPose,
                dx = tx - x,
                dz = tz - z
              if (
                Math.hypot(dx, dz) < 0.47 ||
                performance.now() - start > 45000
              ) {
                for (const k of [...keys]) set(k, false)
                if (Math.hypot(dx, dz) < 0.47) resolve()
                else
                  reject(
                    Error(
                      'Trajet bloqué : ' + JSON.stringify({ x, z, tx, tz }),
                    ),
                  )
                return
              }
              const f = -Math.sin(yaw) * dx - Math.cos(yaw) * dz,
                r = Math.cos(yaw) * dx - Math.sin(yaw) * dz
              const threshold = Math.max(
                0.12,
                Math.max(Math.abs(f), Math.abs(r)) * 0.38,
              )
              set('KeyW', f > threshold)
              set('KeyS', f < -threshold)
              set('KeyD', r > threshold)
              set('KeyA', r < -threshold)
              requestAnimationFrame(frame)
            }
            frame()
          }),
        [x, z],
      )
    }
    async function runPlayer(page) {
      const { era } = await page.evaluate(() => window.observedPose)
      await walk(page, 3, 4)
      await walk(page, 3, -4)
      await walk(page, 0, -5)
      const exits = [
        [0, -1],
        [-1, 0],
        [1, 0],
        [0, 1],
      ]
      for (let wing = 0; wing < (verify3d ? 1 : 4); wing++) {
        const [fx, fz] = exits[wing],
          id = era * 4 + wing
        if (wing) {
          const [px, pz] = exits[wing - 1]
          await walk(page, px * 15, pz * 15)
          await walk(page, px * 5, pz * 5)
          if (px === -1 && fx === 1) {
            await walk(page, -4, 4)
            await walk(page, 4, 4)
          } else await walk(page, px * 4 + fx * 4, pz * 4 + fz * 4)
        }
        await walk(page, fx * 5, fz * 5)
        await walk(page, fx * 14, fz * 14)
        for (const [step, spec] of workshops[id].entries()) {
          const target = pointOf(id, step)
          // Approach from the inner side of the plinth.
          if (step > 0) await walk(page, fx * 16, fz * 16)
          await walk(page, target.x - fx * 0.85, target.z - fz * 0.85)
          const action = button(page, spec.label)
          await action.waitFor()
          await action.click()
          const updated = () =>
            page.evaluate(
              (i) =>
                document.querySelectorAll('.task-track li b')[i]?.textContent,
              wing,
            )
          const before = step + '/' + workshops[id].length
          if (spec.align) {
            const until = Date.now() + 12000
            while ((await updated()) === before && Date.now() < until) {
              await page.waitForTimeout(130)
              await action.evaluateAll((nodes) => nodes[0]?.click())
            }
          }
          if (verify3d || wing < 3 || step + 1 < workshops[id].length) {
            await page.waitForFunction(
              ({ wing, before }) => {
                const status =
                  document.querySelectorAll('.task-track li b')[wing]
                return status && status.textContent !== before
              },
              { wing, before },
            )
          }
        }
        if (verify3d || wing < 3)
          await page.locator('.task-track li.done').nth(wing).waitFor()
      }
    }
    await runPlayer(host)
    if (verify3d) {
      await guest
        .locator('.team-alert')
        .getByRole('heading', { name: 'Mission accomplie' })
        .waitFor()
      await host.evaluate(async () => {
        const path = performance
          .getEntriesByType('resource')
          .find((r) =>
            new URL(r.name).pathname.endsWith('/src/coop/visitors.js'),
          ).name
        const { showVisitors } = await import(path)
        const { Scene, PerspectiveCamera } = await import(
          '/node_modules/.vite/deps/three.js'
        )
        const scene = new Scene(),
          camera = new PerspectiveCamera()
        const peer = {
          id: 'h',
          pose() {},
          roster: new Map([['g1', { name: 'Noé', era: 0 }]]),
          poses: new Map([['g1', { x: 3, z: 3, yaw: 0, era: 0 }]]),
        }
        const group = showVisitors(scene, peer, 0)
        group.frame(camera, 0, 0.016)
        const tag = scene.children[0],
          until = Date.now() + 10000
        while (!tag.userData.mixer && Date.now() < until)
          await new Promise((r) => setTimeout(r, 50))
        const meshes = []
        tag.traverse((o) => {
          if (o.isSkinnedMesh) meshes.push(o)
        })
        if (!meshes.length || tag.userData.active.getClip().name !== 'Idle')
          throw Error('Avatar absent')
        peer.poses.get('g1').x = 4
        group.frame(camera, 0, 0.1)
        if (tag.userData.active.getClip().name !== 'Walking')
          throw Error('Marche absente')
        group.dispose()
      })
    } else {
      await runPlayer(guest)
      for (const page of [host, guest]) {
        await page.getByRole('heading', { name: 'Les retrouvailles' }).waitFor()
        await click(page, 'Mettre la cinématique en pause')
        for (let i = 0; i < 3; i++) await click(page, 'Suite')
        await page.getByText(/collaborer tout au long de son histoire/).waitFor()
        await click(page, 'Retrouver le groupe')
        await page
          .getByRole('heading', { name: 'De nouveau ensemble' })
          .waitFor()
      }
    }
    assert.deepEqual(errors, [])
    console.log('Ateliers physiques, déplacements et synchronisation vérifiés.')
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
