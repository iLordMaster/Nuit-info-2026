import * as THREE from 'three'
import { workshops, pointOf, stageOf, reach } from './workshops.js'

export function mountWorkshops(scene, camera, era) {
  const owned = new Set()
  function metal(color, glow = false) {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.46,
      metalness: 0.46,
      ...(glow ? { emissive: color, emissiveIntensity: 0.75 } : {}),
    })
    owned.add(m)
    return m
  }
  const dark = metal('#293643'),
    steel = metal('#cad2cf'),
    gold = metal('#ffc053', true),
    teal = metal('#61ffe0', true),
    glass = metal('#4d9eb8'),
    orange = metal('#e66b37')
  function piece(g, geo, m, x = 0, y = 0, z = 0) {
    owned.add(geo)
    const p = new THREE.Mesh(geo, m)
    p.position.set(x, y, z)
    g.add(p)
    return p
  }
  const box = (g, m, x, y, z, w, h, d) =>
    piece(g, new THREE.BoxGeometry(w, h, d), m, x, y, z)
  const drum = (g, m, x, y, z, r, h) =>
    piece(g, new THREE.CylinderGeometry(r, r, h, 20), m, x, y, z)
  function tube(g, m, points, r) {
    const path = new THREE.CatmullRomCurve3(
      points.map((v) => new THREE.Vector3(...v)),
    )
    return piece(g, new THREE.TubeGeometry(path, 36, r, 8, false), m)
  }
  function prop(kind) {
    const g = new THREE.Group()
    g.name = kind
    switch (kind) {
      case 'cable': {
        const coords = Array.from({ length: 42 }, (_, i) => {
          const a = (i / 41) * Math.PI * 3.1
          return [
            Math.cos(a) * (0.38 + i * 0.006),
            0.055 + i * 0.001,
            Math.sin(a) * 0.38 + i * 0.009,
          ]
        })
        tube(g, orange, coords, 0.055)
        for (const [x, y, z] of [coords[0], coords.at(-1)]) {
          box(g, dark, x, y + 0.015, z, 0.2, 0.15, 0.19)
          box(g, steel, x + 0.12, y + 0.015, z, 0.12, 0.09, 0.12)
        }
        break
      }
      case 'camera':
        box(g, dark, 0, 0.22, 0, 0.66, 0.42, 0.34)
        box(g, steel, -0.19, 0.46, 0, 0.19, 0.1, 0.19)
        for (const [z, r, m] of [
          [0.2, 0.21, steel],
          [0.31, 0.19, dark],
          [0.39, 0.15, glass],
        ]) {
          drum(g, m, 0.05, 0.23, z, r, 0.13).rotation.x = Math.PI / 2
        }
        box(g, orange, 0.22, 0.24, -0.19, 0.15, 0.23, 0.06)
        break
      case 'tank':
      case 'vial':
        drum(g, kind === 'tank' ? steel : glass, 0, 0.32, 0, 0.19, 0.59)
        drum(g, dark, 0, 0.06, 0, 0.2, 0.08)
        drum(g, gold, 0, 0.66, 0, 0.13, 0.12)
        drum(g, teal, 0, 0.28, 0, 0.194, 0.09)
        break
      case 'battery':
      case 'chip':
      case 'servo':
        box(g, kind === 'battery' ? orange : dark, 0, 0.12, 0, 0.57, 0.22, 0.46)
        if (kind === 'servo') {
          drum(g, steel, 0, 0.29, 0, 0.21, 0.16)
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4
            box(
              g,
              steel,
              Math.sin(a) * 0.21,
              0.29,
              Math.cos(a) * 0.21,
              0.09,
              0.12,
              0.09,
            )
          }
        } else {
          for (let i = 0; i < 4; i++)
            for (const z of [-0.25, 0.25])
              box(g, gold, (i - 1.5) * 0.12, 0.11, z, 0.055, 0.07, 0.12)
          box(g, teal, 0, 0.24, 0, 0.28, 0.025, 0.18)
        }
        break
      case 'dock':
      case 'plug':
        box(g, dark, 0, 0.11, 0, 0.82, 0.2, 0.52)
        drum(g, steel, 0, 0.23, 0, 0.18, 0.07)
        drum(g, glass, 0, 0.27, 0, 0.115, 0.025)
        box(g, gold, 0.32, 0.22, 0, 0.07, 0.03, 0.17)
        break
      case 'sample':
        box(g, steel, 0, 0.05, 0, 0.84, 0.1, 0.46)
        box(g, glass, 0, 0.13, 0, 0.64, 0.065, 0.31)
        drum(g, teal, 0, 0.17, 0, 0.1, 0.024)
        break
      case 'scope':
        box(g, dark, 0, 0.06, 0, 0.68, 0.12, 0.48)
        tube(
          g,
          steel,
          [
            [-0.22, 0.08, 0],
            [-0.24, 0.54, 0],
            [0, 0.58, 0],
          ],
          0.085,
        )
        drum(g, dark, 0.03, 0.49, 0, 0.11, 0.33)
        drum(g, glass, 0.03, 0.29, 0, 0.08, 0.08)
        break
      case 'lever':
        box(g, dark, 0, 0.08, 0, 0.67, 0.16, 0.46)
        drum(g, steel, 0, 0.18, 0, 0.14, 0.08)
        const shaft = drum(g, steel, 0, 0.37, 0, 0.045, 0.39)
        shaft.rotation.z = -0.24
        box(g, orange, 0.05, 0.57, 0, 0.31, 0.13, 0.15)
        break
      case 'dish':
        drum(g, steel, 0, 0.18, 0, 0.07, 0.36)
        piece(
          g,
          new THREE.SphereGeometry(
            0.43,
            24,
            10,
            0,
            Math.PI * 2,
            Math.PI * 0.62,
            Math.PI * 0.38,
          ),
          glass,
          0,
          0.59,
          0,
        )
        drum(g, gold, 0, 0.39, 0, 0.04, 0.45)
        break
      case 'wheel':
        const torus = piece(
          g,
          new THREE.TorusGeometry(0.34, 0.056, 8, 32),
          orange,
          0,
          0.12,
          0,
        )
        torus.rotation.x = Math.PI / 2
        for (let i = 0; i < 3; i++)
          box(g, steel, 0, 0.12, 0, 0.63, 0.065, 0.048).rotation.y =
            (i * Math.PI) / 3
        drum(g, dark, 0, 0.12, 0, 0.09, 0.19)
        break
    }
    return g
  }
  const nodes = [],
    rings = [],
    leads = [],
    trophies = []
  const carried = new THREE.Group()
  camera.add(carried)
  scene.add(camera)
  carried.position.set(0.4, -0.34, -0.82)
  carried.scale.setScalar(0.44)
  let carriedId = null,
    stageMap = [],
    currentTime = 0,
    still = false
  const pulses = []
  for (let i = 0; i < 4; i++) {
    const id = era * 4 + i
    workshops[id].forEach((s, step) => {
      const pos = pointOf(id, step),
        root = new THREE.Group()
      root.position.set(pos.x, pos.y, pos.z)
      scene.add(root)
      if (!s.pickup) {
        box(root, dark, 0, -0.11, 0, 1.06, 0.17, 0.77)
        box(root, steel, 0, -0.53, 0, 0.22, 0.79, 0.25)
        box(root, dark, 0, -0.87, 0, 0.75, 0.09, 0.63)
      }
      const object = prop(s.kind)
      root.add(object)
      const light = piece(
        root,
        new THREE.TorusGeometry(s.pickup ? 0.82 : 0.58, 0.025, 6, 48),
        gold,
        0,
        s.pickup ? 0.006 : 0.018,
        0,
      )
      light.rotation.x = Math.PI / 2
      const node = {
        id,
        step,
        kind: 'workshop',
        object: root,
        model: object,
        light,
        pos,
      }
      if (s.align) {
        const dial = new THREE.Group()
        dial.position.y = 0.72
        root.add(dial)
        const ring = piece(
          dial,
          new THREE.TorusGeometry(0.32, 0.025, 6, 40),
          steel,
        )
        ring.rotation.x = Math.PI / 2
        const arc = piece(
          dial,
          new THREE.TorusGeometry(0.32, 0.047, 7, 12, 0.84),
          teal,
        )
        arc.rotation.set(Math.PI / 2, 0, -0.42)
        const hand = new THREE.Group()
        dial.add(hand)
        box(hand, gold, 0.16, 0, 0, 0.34, 0.05, 0.045)
        node.hand = hand
      }
      nodes.push(node)
    })
    const last = pointOf(id, workshops[id].length - 1)
    const badge = new THREE.Group()
    badge.position.set(last.x, 1.95, last.z)
    tube(
      badge,
      teal,
      [
        [-0.24, 0, 0],
        [-0.08, -0.14, 0],
        [0.27, 0.23, 0],
      ],
      0.045,
    )
    scene.add(badge)
    trophies.push(badge)
    const p = pointOf(id, 0),
      ring = piece(
        scene,
        new THREE.TorusGeometry(0.85, 0.037, 8, 48),
        teal,
        p.x,
        0.045,
        p.z,
      )
    ring.rotation.x = Math.PI / 2
    rings.push(ring)
    if (workshops[id][0].kind === 'cable') {
      const a = pointOf(id, 1),
        b = pointOf(id, 2)
      const lead = tube(
        scene,
        orange,
        [
          [a.x, 0.99, a.z],
          [a.x + 0.28, 0.12, a.z + 0.25],
          [(a.x + b.x) / 2, 0.07, (a.z + b.z) / 2 + 0.65],
          [b.x - 0.22, 0.15, b.z + 0.3],
          [b.x, 0.99, b.z],
        ],
        0.042,
      )
      leads.push({ id, lead })
    }
  }
  function sync(state) {
    const before = stageMap
    stageMap = Array.from({ length: 4 }, (_, i) => stageOf(state, era * 4 + i))
    for (let i = 0; i < 4; i++) {
      if (before[i] == null || stageMap[i] <= before[i]) continue
      const node = nodes.find(
        (n) => n.id === era * 4 + i && n.step === stageMap[i] - 1,
      )
      if (node) pulses.push({ node, start: currentTime })
    }
    nodes.forEach((n) => {
      const stage = stageMap[n.id % 4],
        spec = workshops[n.id][n.step]
      n.object.visible = !spec.pickup || stage === 0
      n.light.material = n.step < stage ? teal : n.step === stage ? gold : dark
      if (n.step < stage && spec.fits && !n.installed) {
        n.installed = prop(spec.fits)
        n.installed.position.y = 0.28
        n.object.add(n.installed)
      }
      if (n.step < stage && spec.kind === 'lever') n.model.rotation.z = 0.4
    })
    trophies.forEach((b, i) => {
      b.visible = stageMap[i] === workshops[era * 4 + i].length
      rings[i].visible = b.visible
    })
    leads.forEach(
      ({ id, lead }) => (lead.visible = state.restored.includes(id)),
    )
    const holding = nodes.find(
      (n) =>
        workshops[n.id][0].pickup &&
        stageMap[n.id % 4] > 0 &&
        stageMap[n.id % 4] < workshops[n.id].length,
    )
    if ((holding?.id ?? null) !== carriedId) {
      carried.clear()
      carriedId = holding?.id ?? null
      if (holding) carried.add(prop(workshops[holding.id][0].kind))
    }
  }
  function offset(n) {
    return (
      Math.sin((currentTime / 1000) * (still ? 0.8 : 1.45) + n.step * 1.3) *
      1.95
    )
  }
  return {
    nodes,
    sync,
    offset,
    next(id) {
      return nodes.find((n) => n.id === id && n.step === stageMap[id % 4])
    },
    nearby(x, z) {
      return nodes
        .filter(
          (n) =>
            n.step === stageMap[n.id % 4] &&
            Math.hypot(n.pos.x - x, n.pos.z - z) <= reach,
        )
        .sort(
          (a, b) =>
            Math.hypot(a.pos.x - x, a.pos.z - z) -
            Math.hypot(b.pos.x - x, b.pos.z - z),
        )[0]
    },
    frame(time, reduced) {
      currentTime = time
      still = reduced
      for (let i = pulses.length - 1; i >= 0; i--) {
        const { node, start } = pulses[i],
          t = Math.min(1, (time - start) / 620)
        node.light.scale.setScalar(
          reduced ? 1 : 1 + 0.42 * Math.sin(t * Math.PI),
        )
        if (t === 1) pulses.splice(i, 1)
      }
      for (const n of nodes)
        if (n.hand)
          n.hand.rotation.y = n.step < stageMap[n.id % 4] ? 0 : offset(n)
      for (const b of trophies)
        if (b.visible) b.quaternion.copy(camera.quaternion)
    },
    dispose() {
      camera.remove(carried)
      for (const item of owned) item.dispose()
    },
  }
}
