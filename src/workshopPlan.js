import { workshops, pointOf, stageOf, reach } from './workshops.js'

// An overhead walking view for devices that cannot create a WebGL context.
export function mountWorkshopPlan(canvas, context) {
  const ctx = canvas.getContext('2d')
  const keys = new Set()
  let x = 0,
    z = 4,
    zone = -1,
    frame = 0,
    previous = 0,
    lastAction = '',
    target = null,
    angle = 0,
    disposed = false
  function keysDown(e) {
    if (
      !context().depth &&
      !context().trip &&
      [
        'KeyW',
        'KeyZ',
        'KeyA',
        'KeyQ',
        'KeyS',
        'KeyD',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'KeyE',
      ].includes(e.code)
    ) {
      e.preventDefault()
      keys.add(e.code)
      if (e.code === 'KeyE' && !e.repeat) actNearby()
    }
  }
  const keysUp = (e) => keys.delete(e.code)
  const blur = () => keys.clear()
  function actNearby() {
    const c = context()
    if (!target || c.depth || c.trip || c.arrival || zone !== target.id) return
    const { id, step } = target
    if (workshops[id][step].align && Math.abs(angle) > 0.42) {
      c.announce('Attendez que l’aiguille atteigne le secteur vert.', 'miss')
      return
    }
    c.party?.pose(x, z, 0, true)
    c.dispatch({
      type: 'workshop',
      id,
      step,
      position: { x, z },
      offset: angle,
    })
  }
  function draw(time) {
    if (disposed) return
    const c = context(),
      era = c.state.era
    const dt = Math.min((time - previous) / 1000, 0.06)
    previous = time
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const scale = Math.min(width / 58, height / 58),
      ox = width / 2,
      oz = height / 2
    if (!c.depth && !c.trip && !c.arrival) {
      const on = (...codes) => (codes.some((code) => keys.has(code)) ? 1 : 0)
      const dx = on('KeyD', 'ArrowRight') - on('KeyA', 'KeyQ', 'ArrowLeft')
      const dz = on('KeyS', 'ArrowDown') - on('KeyW', 'KeyZ', 'ArrowUp')
      const step = (dt * 5) / (dx && dz ? Math.SQRT2 : 1)
      const valid = (a, b) => {
        const ax = Math.abs(a),
          az = Math.abs(b)
        return (
          (ax < 7 && az < 7) ||
          (ax < 2.65 && az < 13) ||
          (az < 2.65 && ax < 13) ||
          (ax < 7.35 && az >= 12 && az < 26) ||
          (az < 7.35 && ax >= 12 && ax < 26)
        )
      }
      if (valid(x + dx * step, z)) x += dx * step
      if (valid(x, z + dz * step)) z += dz * step
      const next =
        Math.max(Math.abs(x), Math.abs(z)) < 12
          ? -1
          : era * 4 +
            (Math.abs(x) > Math.abs(z) ? (x < 0 ? 1 : 2) : z < 0 ? 0 : 3)
      if (zone !== next) {
        zone = next
        c.dispatch({ type: 'room', id: next })
      }
      c.party?.pose(x, z, 0)
    } else keys.clear()
    ctx.fillStyle = '#111c23'
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.translate(ox, oz)
    ctx.scale(scale, scale)
    ctx.fillStyle = '#364952'
    ctx.fillRect(-7, -7, 14, 14)
    ctx.fillRect(-2.65, -13, 5.3, 26)
    ctx.fillRect(-13, -2.65, 26, 5.3)
    for (const [bx, bz, w, h] of [
      [-7.35, -26, 14.7, 14],
      [-26, -7.35, 14, 14.7],
      [12, -7.35, 14, 14.7],
      [-7.35, 12, 14.7, 14],
    ])
      ctx.fillRect(bx, bz, w, h)
    target = null
    for (let i = 0; i < 4; i++) {
      const id = era * 4 + i,
        n = stageOf(c.state, id),
        done = n === workshops[id].length
      for (const [step, task] of workshops[id].entries()) {
        if (task.pickup && n > 0) continue
        const p = pointOf(id, step)
        ctx.strokeStyle =
          n === step ? '#ffd67f' : step < n ? '#86f4be' : '#758795'
        ctx.fillStyle = ctx.strokeStyle
        ctx.lineWidth = 0.24
        ctx.beginPath()
        if (task.kind === 'cable') {
          for (let t = 0; t < 10; t += 0.2) {
            const a = p.x + Math.cos(t) * 0.65,
              b = p.z + Math.sin(t) * 0.4 + t * 0.04
            t ? ctx.lineTo(a, b) : ctx.moveTo(a, b)
          }
          ctx.stroke()
        } else if (task.align) {
          ctx.arc(p.x, p.z, 0.8, 0, Math.PI * 2)
          ctx.stroke()
        } else ctx.fillRect(p.x - 0.5, p.z - 0.4, 1, 0.8)
        if (step === n && zone === id && Math.hypot(p.x - x, p.z - z) <= reach)
          target = { id, step }
      }
      if (done) {
        const p = pointOf(id, 0)
        ctx.font = 'bold 2px sans-serif'
        ctx.fillStyle = '#86f4be'
        ctx.fillText('✓', p.x, p.z)
      }
    }
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(x, z, 0.55, 0, Math.PI * 2)
    ctx.fill()
    angle = target ? Math.sin((time / 1000) * 1.1 + target.step) * 1.95 : 0
    if (target && workshops[target.id][target.step].align) {
      const p = pointOf(target.id, target.step)
      ctx.strokeStyle = '#79f7c5'
      ctx.lineWidth = 0.34
      ctx.beginPath()
      ctx.arc(p.x, p.z, 0.85, -0.42, 0.42)
      ctx.stroke()
      ctx.strokeStyle = '#ffd67f'
      ctx.beginPath()
      ctx.moveTo(p.x, p.z)
      ctx.lineTo(p.x + Math.cos(angle) * 0.82, p.z + Math.sin(angle) * 0.82)
      ctx.stroke()
    }
    ctx.restore()
    const label = target ? workshops[target.id][target.step].label : ''
    if (label !== lastAction) {
      lastAction = label
      c.setReach(label)
    }
    frame = requestAnimationFrame(draw)
  }
  window.addEventListener('keydown', keysDown)
  window.addEventListener('keyup', keysUp)
  window.addEventListener('blur', blur)
  if (context().state.room !== -1) context().dispatch({ type: 'room', id: -1 })
  frame = requestAnimationFrame(draw)
  return {
    actNearby,
    aimedExhibit() {
      return target?.id
    },
    move(code, down) {
      if (down) keys.add(code)
      else keys.delete(code)
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', keysDown)
      window.removeEventListener('keyup', keysUp)
      window.removeEventListener('blur', blur)
    },
  }
}
