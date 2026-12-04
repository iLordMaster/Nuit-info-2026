let ctx,
  master,
  drone = []
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.22
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
export function tone(type = 'tap') {
  const c = audio()
  if (!c) return
  const notes = {
    system: [329.63, 659.25, 987.77, 830.61],
    tap: [392],
    find: [440, 660],
    travel: [110, 220, 330],
    success: [392, 494, 587, 784],
    miss: [196, 185],
  }
  ;(notes[type] || notes.tap).forEach((f, i) => {
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + (type === 'system' ? 0.115 : 0.085) * i
    o.type = ['travel', 'system'].includes(type) ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(f, t)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)
    o.connect(g)
    g.connect(master)
    o.start(t)
    o.stop(t + 0.57)
    o.onended = () => {
      o.disconnect()
      g.disconnect()
    }
  })
}
export function ambience(enabled, era = 0) {
  for (const [o, g] of drone) {
    const t = ctx.currentTime
    g.gain.cancelScheduledValues(t)
    g.gain.setTargetAtTime(0.0001, t, 0.09)
    o.stop(t + 0.5)
  }
  drone = []
  if (!enabled) return
  const c = audio()
  if (!c) return
  const root = [73.42, 82.41, 65.41, 87.31][era] || 73.42
  for (const ratio of [1, 1.5, 2.003]) {
    const o = c.createOscillator(),
      g = c.createGain()
    o.frequency.value = root * ratio
    g.gain.value = 0
    g.gain.setTargetAtTime(0.032, c.currentTime, 0.6)
    o.connect(g)
    g.connect(master)
    o.start()
    o.onended = () => {
      o.disconnect()
      g.disconnect()
    }
    drone.push([o, g])
  }
}
export function speak(text) {
  if (!window.speechSynthesis) return
  const voice = speechSynthesis
    .getVoices()
    .find((v) => v.lang?.startsWith('fr'))
  if (!voice) return
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = 'fr-FR'
  u.rate = 0.94
  speechSynthesis.cancel()
  speechSynthesis.speak(u)
}
