import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { eras, exhibits } from './data.js'
import { art, eraArt, exhibitArt } from './visuals.js'
import { showVisitors } from './coop/visitors.js'

const places = [
  [0, -20],
  [-20, 0],
  [20, 0],
  [0, 20],
]
function labelTexture(title, small) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 176
  const g = c.getContext('2d')
  g.fillStyle = '#111819'
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#d6ac74'
  g.fillRect(16, 24, 3, 125)
  g.font = '22px sans-serif'
  g.fillText(small, 49, 55)
  g.fillStyle = '#fff6e7'
  g.font = '48px sans-serif'
  g.fillText(title, 46, 125, 935)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
function mesh(geo, mat, group, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  group.add(m)
  return m
}
export function mountGallery(
  canvas,
  { era, arrival, room, restored, onRoom, onUse, onNearby, onFailure, party },
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: devicePixelRatio < 2,
    alpha: false,
    powerPreference: 'low-power',
  })
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, innerWidth < 700 ? 1.45 : 1.7),
  )
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.17
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(65, 1, 0.08, 95)
  const visitors = party ? showVisitors(scene, party, era) : null
  scene.background = new THREE.Color('#152024')
  scene.fog = new THREE.FogExp2('#253032', 0.017)
  const pmrem = new THREE.PMREMGenerator(renderer),
    studio = new RoomEnvironment()
  const reflection = pmrem.fromScene(studio, 0.035)
  scene.environment = reflection.texture
  scene.environmentIntensity = 0.76
  studio.dispose()
  pmrem.dispose()
  const accent = arrival ? '#efb269' : eras[era].color
  const light = new THREE.HemisphereLight('#e8f0f3', '#7b6857', 1.65)
  scene.add(light)
  const key = new THREE.DirectionalLight('#ffdfab', 2.6)
  key.position.set(-5, 12, 4)
  scene.add(key)
  const rim = new THREE.DirectionalLight('#85ccda', 1.45)
  rim.position.set(4, 5, -7)
  scene.add(rim)
  const materials = new Set(),
    textures = new Set(),
    geos = new Set(),
    batches = new Map(),
    animated = [],
    targets = [],
    desks = [],
    energy = []
  let nearby = null
  let active = true,
    disposed = false,
    raf = 0,
    yaw = 0,
    pitch = 0,
    zone = -1,
    walking = 0,
    previous = 0,
    phase = 0,
    reduced = false
  const material = (color, roughness = 0.65, metalness = 0.15) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness })
    materials.add(m)
    return m
  }
  const black = material('#182022'),
    wall = material(['#43443e', '#3b494b', '#4c555a', '#263b43'][era]),
    brass = material('#a6804b', 0.33, 0.65),
    bronze = material('#564738', 0.5, 0.5),
    silver = material('#a0abb0', 0.4, 0.65),
    blue = material('#345164'),
    white = material('#d1d1c2')
  const luminous = new THREE.MeshBasicMaterial({ color: accent }),
    amber = new THREE.MeshBasicMaterial({ color: '#ffcf77' })
  materials.add(luminous)
  materials.add(amber)
  const box = new THREE.BoxGeometry(1, 1, 1),
    cylinder = new THREE.CylinderGeometry(1, 1, 1, 32)
  const temp = new THREE.Object3D()
  // Brushed metal and patinated stone catch different parts of the rotunda lighting.
  const grain = document.createElement('canvas')
  grain.width = grain.height = 128
  const brush = grain.getContext('2d')
  brush.fillStyle = '#a39a87'
  brush.fillRect(0, 0, 128, 128)
  for (let j = 0; j < 420; j++) {
    const x = (j * 47) % 128,
      y = (j * 67) % 128
    brush.fillStyle = j % 3 ? '#b5a99260' : '#645f5745'
    brush.fillRect(x, y, 3 + (j % 51), 1)
  }
  const grainMap = new THREE.CanvasTexture(grain)
  grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping
  grainMap.repeat.set(3, 3)
  textures.add(grainMap)
  for (const m of [brass, bronze, silver]) {
    m.roughnessMap = grainMap
    m.bumpMap = grainMap
    m.bumpScale = 0.019
  }
  wall.bumpMap = grainMap
  wall.bumpScale = 0.032

  function block(x, y, z, w, h, d, mat = wall, angle = 0, shape = box) {
    temp.position.set(x, y, z)
    temp.rotation.set(0, angle, 0)
    temp.scale.set(w, h, d)
    temp.updateMatrix()
    const geom = shape.toNonIndexed()
    if (mat === wall || mat === ceiling) {
      const p = geom.attributes.position,
        n = geom.attributes.normal,
        uv = geom.attributes.uv
      for (let i = 0; i < p.count; i++) {
        const top = Math.abs(n.getY(i)) > 0.9,
          side = Math.abs(n.getX(i)) > 0.9
        const u = side ? (p.getZ(i) + 0.5) * d : (p.getX(i) + 0.5) * w
        const v = top ? (p.getZ(i) + 0.5) * d : (p.getY(i) + 0.5) * h
        uv.setXY(i, u / 3.7, v / (top ? 3.7 : 6.8))
      }
    }
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(geom.applyMatrix4(temp.matrix))
  }
  function round(x, y, z, r, h, mat) {
    block(x, y, z, r, h, r, mat, 0, cylinder)
  }
  const surfaces = new THREE.TextureLoader()
  function surface(name) {
    const tex = surfaces.load(art(name))
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.anisotropy = 4
    textures.add(tex)
    return tex
  }
  wall.map = surface('boiserie')
  wall.color.set(['#beb09b', '#96adae', '#a3b1b9', '#92a5ac'][era])
  brass.map = surface('laiton')
  brass.color.set('#f4d7a5')
  bronze.map = brass.map
  const ceiling = material('#a0a9ac', 0.56, 0.28)
  ceiling.map = surface('caisson')
  const floorMap = surface('dallage')
  textures.add(floorMap)
  floorMap.repeat.set(13, 13)
  floorMap.anisotropy = 4
  const floor = material('#eeeeea', 0.54, 0.23)
  floor.map = floorMap
  const ground = mesh(new THREE.PlaneGeometry(58, 58), floor, scene)
  ground.rotation.x = -Math.PI / 2
  const poolMap = new Map(),
    loader = new THREE.TextureLoader()
  function panelImage(url) {
    if (!poolMap.has(url)) {
      const t = loader.load(url)
      t.colorSpace = THREE.SRGBColorSpace
      const m = new THREE.MeshBasicMaterial({ map: t, color: '#ddd9cd' })
      materials.add(m)
      textures.add(t)
      poolMap.set(url, m)
    }
    return poolMap.get(url)
  }
  function sign(g, title, sub, x, y, z, w) {
    const t = labelTexture(title, sub)
    textures.add(t)
    const m = new THREE.MeshBasicMaterial({ map: t })
    materials.add(m)
    mesh(new THREE.PlaneGeometry(w, (w * 176) / 1024), m, g, x, y, z)
  }
  // Each wing opens through its own bronze arch and ends in an individual exhibition room.
  for (let i = 0; i < 4; i++) {
    const a = [0, Math.PI / 2, -Math.PI / 2, Math.PI][i],
      cos = Math.cos(a),
      sin = Math.sin(a)
    function pos(x, z) {
      return [x * cos + z * sin, -x * sin + z * cos]
    }
    function b(x, y, z, w, h, d, m) {
      const [X, Z] = pos(x, z)
      block(X, y, Z, w, h, d, m, a)
    }
    for (const side of [-1, 1]) {
      b(side * 5.25, 3.7, -7.5, 4.5, 7.4, 0.45, wall)
      b(side * 3.1, 3.2, -9.9, 0.4, 6.4, 5.4, wall)
      b(side * 5.5, 3.5, -12.4, 5, 7, 0.35, wall)
      b(side * 8, 3.6, -19.5, 0.45, 7.2, 14.5, wall)
      b(side * 3.02, 2.6, -7.16, 0.3, 5.2, 0.7, brass)
      b(side * 3.08, 2.5, -6.79, 0.065, 4.9, 0.035, luminous)
      b(side * 3.0, 0.05, -9.5, 0.1, 0.05, 5, luminous)
      for (let j = 0; j < 3; j++) {
        b(side * 7.73, 3.6, -14.6 - j * 4, 0.48, 7.2, 0.5, bronze)
        b(side * 7.47, 3.6, -14.6 - j * 4, 0.055, 5.8, 0.09, luminous)
      }
      b(side * 5.8, 0.56, -19.6, 1.5, 1.12, 4.8, black)
      b(side * 5.8, 1.17, -19.6, 1.54, 0.07, 4.8, brass)
      const [deskX, deskZ] = pos(side * 5.8, -19.6),
        deskKind = side === -1 ? 'document' : 'reserve'
      const hit = mesh(
        new THREE.BoxGeometry(1.5, 1.65, 4.8),
        new THREE.MeshBasicMaterial({ visible: false }),
        scene,
        deskX,
        0.83,
        deskZ,
      )
      hit.rotation.y = a
      materials.add(hit.material)
      desks.push({ x: deskX, z: deskZ, kind: deskKind, id: era * 4 + i, hit })
      for (let n = 0; n < 3; n++) {
        b(side * 5.02, 0.58, -21.0 + n * 1.38, 0.08, 0.68, 1.19, bronze)
        b(side * 4.96, 0.69, -21.0 + n * 1.38, 0.07, 0.075, 0.39, brass)
      }
      for (let k = 0; k < 4; k++)
        b(
          side * 5.8,
          1.23 + k * 0.055,
          -19 + k * 0.27,
          0.75,
          0.055,
          0.58,
          k % 2 ? white : bronze,
        )
      for (let j = 0; j < 3; j++)
        b(side * (3.45 + j * 0.12), 5.85 - j * 0.18, -7.2, 1, 0.25, 0.7, bronze)
    }
    b(0, 6.5, -7.5, 15, 2, 0.65, wall)
    b(0, 5.46, -7.15, 7.4, 0.22, 0.6, brass)
    b(0, 3.6, -26.8, 16, 7.2, 0.6, wall)
    b(0, 3.9, -26.4, 10.5, 5.65, 0.18, brass)
    b(0, 6.97, -19.5, 15.8, 0.22, 14.5, ceiling)
    for (let j = 0; j < 5; j++) {
      b(0, 6.77, -13.3 - j * 2.9, 15.6, 0.24, 0.22, bronze)
      b(0, 6.62, -13.3 - j * 2.9, 4.4, 0.06, 0.14, luminous)
    }
    const bay = new THREE.Group()
    bay.rotation.y = a
    scene.add(bay)
    mesh(
      new THREE.PlaneGeometry(10.22, 5.39),
      panelImage(arrival ? eraArt(i) : exhibitArt(era * 4 + i)),
      bay,
      0,
      3.9,
      -26.27,
    )
    sign(
      bay,
      arrival ? eras[i].name : exhibits[era * 4 + i].name,
      arrival
        ? eras[i].period
        : 'GALERIE ' + ['NORD', 'OUEST', 'EST', 'SUD'][i],
      0,
      5.17,
      -6.78,
      5.7,
    )
    const [cx, cz] = places[i]
    round(cx, 0.18, cz, 2.55, 0.36, black)
    round(cx, 0.4, cz, 2.19, 0.09, brass)
    round(cx, 0.78, cz, 1.72, 0.67, black)
    round(cx, 1.15, cz, 1.8, 0.09, brass)
    const beam = mesh(
      new THREE.TorusGeometry(1.8, 0.035, 8, 48),
      luminous,
      scene,
      cx,
      1.21,
      cz,
    )
    beam.rotation.x = Math.PI / 2
    beam.visible = restored.includes(era * 4 + i)
    energy.push(beam)
    const plaqueGroup = new THREE.Group()
    plaqueGroup.rotation.y = a
    scene.add(plaqueGroup)
    sign(
      plaqueGroup,
      exhibits[era * 4 + i].name,
      'COLLECTION  ' + String(era * 4 + i + 1).padStart(3, '0'),
      0,
      0.84,
      -18.27,
      1.8,
    )
    const model = new THREE.Group()
    model.position.set(cx, 2.65, cz)
    scene.add(model)
    const piece = (geo, mat, ...coords) => mesh(geo, mat, model, ...coords)
    const modelBox = (x, y, z, w, h, d, m) =>
      piece(new THREE.BoxGeometry(w, h, d), m, x, y, z)
    const sphere = (r, m, x = 0, y = 0, z = 0) =>
      piece(new THREE.SphereGeometry(r, 20, 14), m, x, y, z)
    const ring = (r, t, m) => piece(new THREE.TorusGeometry(r, t, 12, 64), m)
    const rod = (ax, ay, az, bx, by, bz, r, m) => {
      const p = new THREE.Vector3(ax, ay, az),
        q = new THREE.Vector3(bx, by, bz),
        v = q.clone().sub(p)
      const n = piece(new THREE.CylinderGeometry(r, r, v.length(), 8), m)
      n.position.copy(p).addScaledVector(v, 0.5)
      n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())
      return n
    }
    const id = era * 4 + i
    if (id === 0) {
      const chassis = new THREE.Group()
      model.add(chassis)
      chassis.rotation.set(0.49, 0.24, -0.41)
      mesh(new THREE.CylinderGeometry(0.48, 0.61, 1.67, 36), brass, chassis)
      mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 0.27, 36),
        silver,
        chassis,
        0,
        0.93,
        0,
      )
      mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 0.025, 36),
        black,
        chassis,
        0,
        1.08,
        0,
      )
      for (let n = 0; n < 6; n++)
        mesh(
          new THREE.CylinderGeometry(
            0.5 + n * 0.021,
            0.5 + n * 0.021,
            0.031,
            36,
          ),
          bronze,
          chassis,
          0,
          0.61 - n * 0.24,
          0,
        )
      for (const side of [-1, 1]) {
        const cell = new THREE.Group()
        cell.position.set(side * 1.17, 0, 0)
        cell.rotation.x = 0.15
        chassis.add(cell)
        mesh(new THREE.BoxGeometry(1.28, 1.06, 0.075), silver, cell)
        for (let x = 0; x < 4; x++)
          for (let y = 0; y < 3; y++)
            mesh(
              new THREE.BoxGeometry(0.284, 0.31, 0.025),
              blue,
              cell,
              (x - 1.5) * 0.3,
              (y - 1) * 0.33,
              0.046,
            )
      }
      rod(0, -0.78, 0, 0, -1.03, 0.2, 0.14, silver)
    } else if (id === 1 || id === 6 || id === 10 || id === 14) {
      for (let n = 0; n < 14; n++) {
        const theta = n * 2.399,
          yy = 1 - (2 * n) / 13,
          rr = Math.sqrt(1 - yy * yy)
        const rad = id === 14 ? 0.93 : 0.8
        sphere(
          0.27 + (n % 3) * 0.04,
          n % 4 ? white : brass,
          Math.cos(theta) * rr * rad,
          yy * rad,
          Math.sin(theta) * rr * rad,
        )
      }
      sphere(0.74, id === 10 ? blue : bronze)
      ring(1.28, 0.035, luminous).rotation.x = 0.83
    } else if (id === 2 || id === 12) {
      const coin = piece(
        new THREE.CylinderGeometry(0.97, 0.97, 0.25, 48),
        brass,
      )
      coin.rotation.x = Math.PI / 2
      ring(0.83, 0.035, luminous).position.z = 0.14
      for (let n = 0; n < 5; n++)
        modelBox(
          (n - 2) * 0.2,
          0,
          0.15,
          0.075,
          1.05 - Math.abs(n - 2) * 0.2,
          0.04,
          bronze,
        )
    } else if (id === 3) {
      modelBox(0, 0, 0, 1.1, 1.98, 0.19, silver)
      modelBox(0, 0.03, 0.12, 1.04, 1.91, 0.08, black)
      modelBox(0, 0.1, 0.165, 0.92, 1.47, 0.02, blue)
      for (let j = 0; j < 12; j++)
        modelBox(
          ((j % 3) - 1) * 0.28,
          0.62 - Math.floor(j / 3) * 0.31,
          0.19,
          0.17,
          0.18,
          0.03,
          j % 3 ? luminous : brass,
        )
      sphere(0.09, brass, 0, -0.81, 0.17)
    } else if (id === 4 || id === 8) {
      for (let n = 0; n < 9; n++) {
        const x = (Math.floor(n / 3) - 1) * 0.95,
          y = ((n % 3) - 1) * 0.75
        sphere(0.15, brass, x, y, 0)
        if (n < 6)
          for (let j = -1; j <= 1; j++)
            rod(x, y, 0, x + 0.95, j * 0.75, 0, 0.019, luminous)
      }
    } else if (id === 5 || id === 7 || id === 13) {
      sphere(id === 7 ? 0.7 : 0.38, id === 7 ? black : amber)
      for (let n = 0; n < 3; n++) {
        const r = ring(
          0.67 + n * 0.27,
          0.045 + n * 0.01,
          n % 2 ? brass : luminous,
        )
        r.rotation.set(0.6 * n, 0.35 * n, 0.25 * n)
      }
    } else if (id === 9 || id === 11) {
      for (let n = 0; n < 12; n++) {
        const x = ((n % 4) - 1.5) * 0.56,
          z = (Math.floor(n / 4) - 1) * 0.62,
          h = 0.27 + ((n * 5) % 11) * 0.09
        if (id === 9) {
          modelBox(x, -0.6 + h / 2, z, 0.4, h, 0.4, silver)
          modelBox(x, -0.59 + h, z, 0.36, 0.06, 0.34, luminous)
        } else {
          const dome = sphere(0.36, white, x, -0.45, z)
          dome.scale.y = 0.7
          rod(x, -0.53, z, x + 0.6, -0.53, z, 0.1, silver)
        }
      }
    } else {
      for (let n = 0; n < 5; n++) {
        piece(
          new THREE.CylinderGeometry(
            0.85 - n * 0.085,
            0.85 - n * 0.085,
            0.09,
            40,
          ),
          brass,
          0,
          0.85 - n * 0.37,
          0,
        )
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4
          rod(
            Math.cos(a) * (0.68 - n * 0.07),
            0.85 - n * 0.37,
            Math.sin(a) * (0.68 - n * 0.07),
            Math.cos(a + 0.13) * (0.63 - n * 0.07),
            0.5 - n * 0.37,
            Math.sin(a + 0.13) * (0.63 - n * 0.07),
            0.022,
            k % 2 ? bronze : silver,
          )
        }
      }
    }
    animated.push({
      g: model,
      y: model.position.y,
      restored: restored.includes(id),
    })
    targets.push({ x: cx, z: cz, zone: id })
  }
  // Rotating armillary and engraved brass piers in the rotunda.
  for (let j = 0; j < 4; j++) {
    round(0, 0.08 + j * 0.14, 0, 2.65 - j * 0.34, 0.15, j % 2 ? brass : black)
  }
  mesh(
    new THREE.CylinderGeometry(8.8, 10.6, 2.5, 48, 1, true),
    bronze,
    scene,
    0,
    7.8,
    0,
  )
  const domeMat = material('#3f5256', 0.3, 0.55)
  domeMat.side = THREE.BackSide
  mesh(
    new THREE.SphereGeometry(9.7, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    domeMat,
    scene,
    0,
    7.2,
    0,
  )
  for (let i = 0; i < 4; i++) {
    const hoop = mesh(
      new THREE.TorusGeometry(8.6 - i * 1.53, 0.085, 8, 64),
      i % 2 ? brass : silver,
      scene,
      0,
      8.1 + i * 1.79,
      0,
    )
    hoop.rotation.x = Math.PI / 2
  }
  for (let j = 0; j < 36; j++) {
    const a = (j * Math.PI) / 18
    block(
      Math.cos(a) * 7.2,
      7.8,
      Math.sin(a) * 7.2,
      0.11,
      0.7,
      1.3,
      brass,
      -a + Math.PI / 2,
    )
  }
  for (const x of [-6.6, 6.6])
    for (const z of [-6.6, 6.6]) {
      for (let n = 0; n < 12; n++) {
        const a = (n * Math.PI) / 6
        round(
          x + Math.cos(a) * 0.48,
          3.2,
          z + Math.sin(a) * 0.48,
          0.07,
          6.2,
          brass,
        )
      }
      for (let k = 0; k < 4; k++) {
        round(x, 0.2 + k * 0.13, z, 0.84 - k * 0.095, 0.12, bronze)
        round(x, 6.5 + k * 0.15, z, 0.58 + k * 0.09, 0.14, brass)
      }
    }
  const core = new THREE.Group()
  core.position.y = 2.8
  scene.add(core)
  const ember = material('#f8c57a', 0.3, 0.28)
  ember.emissive.set('#f3aa46')
  ember.emissiveIntensity = 0.76
  mesh(new THREE.IcosahedronGeometry(0.43, 1), ember, core)
  const lattice = mesh(new THREE.IcosahedronGeometry(0.63, 1), brass, core)
  const latticeMat = new THREE.MeshStandardMaterial({
    color: '#ad8754',
    metalness: 0.65,
    roughness: 0.3,
    wireframe: true,
  })
  materials.add(latticeMat)
  lattice.material = latticeMat
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 96
  const glowPen = glowCanvas.getContext('2d')
  const gl = glowPen.createRadialGradient(48, 48, 0, 48, 48, 48)
  gl.addColorStop(0, 'rgba(255,222,153,.76)')
  gl.addColorStop(0.18, 'rgba(255,170,48,.36)')
  gl.addColorStop(0.55, 'rgba(245,119,21,.09)')
  gl.addColorStop(1, 'rgba(242,107,30,0)')
  glowPen.fillStyle = gl
  glowPen.fillRect(0, 0, 96, 96)
  const glowTex = new THREE.CanvasTexture(glowCanvas)
  textures.add(glowTex)
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  materials.add(glowMat)
  const halo = new THREE.Sprite(glowMat)
  halo.scale.setScalar(2.8)
  core.add(halo)
  for (let j = 0; j < 16; j++) {
    const a = j * 2.399,
      r = 1.2 + (j % 5) * 0.21
    const f = mesh(
      new THREE.TetrahedronGeometry(0.041 + (j % 3) * 0.029),
      j % 4 ? brass : amber,
      core,
      Math.cos(a) * r,
      Math.sin(a * 2) * 1.23,
      Math.sin(a) * r,
    )
    f.rotation.set(a * 0.3, a * 0.7, a)
  }

  const rings = []
  for (let i = 0; i < 4; i++) {
    const r = mesh(
      new THREE.TorusGeometry(0.91 + i * 0.29, 0.045 + i * 0.017, 12, 80),
      i === 1 ? luminous : brass,
      core,
    )
    r.rotation.set(i * 0.52, 0.55 + i * 0.8, i * 0.52)
    rings.push(r)
    const marks = []
    for (let j = 0; j < 48; j++) {
      const a = (j * Math.PI) / 24
      temp.position.set(
        Math.cos(a) * (0.92 + i * 0.29),
        Math.sin(a) * (0.92 + i * 0.29),
        0.045 + i * 0.017,
      )
      temp.rotation.set(0, 0, a)
      temp.scale.set(j % 4 ? 0.035 : 0.095, 0.012, 0.012)
      temp.updateMatrix()
      marks.push(
        new THREE.BoxGeometry(1, 1, 1).toNonIndexed().applyMatrix4(temp.matrix),
      )
    }
    mesh(mergeGeometries(marks), i % 2 ? silver : bronze, r)
    marks.forEach((g) => g.dispose())
  }
  for (let j = 0; j < 36; j++) {
    const a = (j * Math.PI) / 18
    block(
      Math.sin(a) * 2.94,
      0.018,
      Math.cos(a) * 2.94,
      0.055,
      0.034,
      j % 3 ? 0.16 : 0.3,
      brass,
      a,
    )
  }
  for (const x of [-6.8, 6.8])
    for (const z of [-6.8, 6.8]) {
      round(x, 3.5, z, 0.44, 7, bronze)
      round(x, 0.28, z, 0.7, 0.56, brass)
      round(x, 6.65, z, 0.69, 0.55, brass)
      block(x, 3.5, z, 0.12, 5.9, 0.9, black)
    }
  for (const [mat, gs] of batches) {
    const merged = mergeGeometries(gs)
    mesh(merged, mat, scene)
    gs.forEach((g) => g.dispose())
  }
  box.dispose()
  cylinder.dispose()
  const p = new Float32Array(90 * 3)
  for (let n = 0; n < p.length; n += 3) {
    p[n] = Math.sin(n * 9.7) * 8
    p[n + 1] = 0.35 + (n % 59) * 0.085
    p[n + 2] = Math.cos(n * 7.3) * 8
  }
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const pm = new THREE.PointsMaterial({
    color: '#e6c688',
    size: 0.026,
    transparent: true,
    opacity: 0.7,
  })
  const dust = new THREE.Points(pg, pm)
  scene.add(dust)
  const keys = new Set()
  let drag = null
  function keydown(e) {
    if (
      !active ||
      e.defaultPrevented ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    )
      return
    if (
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
      if (e.code === 'KeyE' && !e.repeat) onUse(undefined, nearby)
    }
  }
  const keyup = (e) => keys.delete(e.code)
  function pd(e) {
    if (!active) return
    canvas.focus({ preventScroll: true })
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0 }
    canvas.setPointerCapture(e.pointerId)
  }
  function mv(e) {
    if (!active || drag?.id !== e.pointerId) return
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    drag.dx += Math.abs(x) + Math.abs(y)
    yaw -= x * 0.005
    pitch = THREE.MathUtils.clamp(pitch - y * 0.004, -0.85, 0.85)
  }
  function pu(e) {
    if (!drag) return
    const tapped = drag.dx < 7
    drag = null
    if (!tapped || !active || e.type === 'pointercancel') return
    const bounds = canvas.getBoundingClientRect(),
      ray = new THREE.Raycaster()
    ray.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((e.clientY - bounds.top) / bounds.height) * 2,
      ),
      camera,
    )
    if (!arrival && zone >= 0) {
      const desk = desks
        .filter((d) => d.id === zone)
        .map((d) => ({ d, h: ray.intersectObject(d.hit)[0] }))
        .filter((v) => v.h)
        .sort((a, b) => a.h.distance - b.h.distance)[0]
      if (desk) {
        onUse(zone, desk.d.kind)
        return
      }
    }
    if (ray.intersectObject(core, true).length && zone === -1) {
      onUse()
      return
    }
    for (let i = 0; i < animated.length; i++)
      if (ray.intersectObject(animated[i].g, true).length) {
        if (arrival) {
          onUse()
          return
        }
        api.go(era * 4 + i)
        onRoom(era * 4 + i)
        onUse(era * 4 + i)
        return
      }
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()
  function walkable(x, z) {
    const X = Math.abs(x),
      Z = Math.abs(z)
    return (
      (X < 7 && Z < 7 && Math.hypot(x, z) > 2.1) ||
      (X < 2.65 && Z < 13) ||
      (Z < 2.65 && X < 13) ||
      (X < 7.35 && Z >= 12 && Z < 26) ||
      (Z < 7.35 && X >= 12 && X < 26)
    )
  }
  function frame(time) {
    raf = 0
    if (disposed || !active || document.hidden) return
    const dt = Math.min(0.055, (time - previous) / 1000 || 0)
    previous = time
    const f =
        Number(keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown')),
      s =
        Number(keys.has('KeyD')) - Number(keys.has('KeyA') || keys.has('KeyQ'))
    yaw +=
      ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) *
      dt *
      1.7
    const step = (dt * 4.6) / (f && s ? Math.SQRT2 : 1),
      dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * step,
      dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * step
    const valid = (x, z) =>
      walkable(x, z) &&
      Math.hypot(x, z) > 2.1 &&
      !targets.some((p) => Math.hypot(x - p.x, z - p.z) < 2)
    if (valid(camera.position.x + dx, camera.position.z))
      camera.position.x += dx
    if (valid(camera.position.x, camera.position.z + dz))
      camera.position.z += dz
    if (!arrival) {
      let next = -1
      const { x, z } = camera.position
      if (Math.max(Math.abs(x), Math.abs(z)) > 12)
        next =
          era * 4 +
          (Math.abs(x) > Math.abs(z) ? (x < 0 ? 1 : 2) : z < 0 ? 0 : 3)
      if (next !== zone) {
        zone = next
        onRoom(next)
      }
    }
    const near =
      (!arrival &&
        zone >= 0 &&
        desks.find(
          (d) =>
            d.id === zone &&
            Math.hypot(camera.position.x - d.x, camera.position.z - d.z) < 2.4,
        )?.kind) ||
      null
    if (near !== nearby) {
      nearby = near
      onNearby(near)
    }
    if (!reduced) {
      walking += f || s ? dt * 9 : 0
      camera.position.y = 2.1 + (s || f ? Math.sin(walking) * 0.035 : 0)
      phase += dt
      rings.forEach((r, i) => {
        r.rotation.y += dt * (0.11 + i * 0.04)
        r.rotation.z += dt * 0.035
      })
      core.position.y = 2.85 + 0.08 * Math.sin(phase * 0.8)
      dust.rotation.y += dt * 0.013
      animated.forEach(({ g, y, restored }, i) => {
        g.rotation.y += dt * (restored ? 0.25 : 0.11)
        g.position.y = y + Math.sin(phase + i) * 0.055
      })
    }
    camera.rotation.order = 'YXZ'
    camera.rotation.set(pitch, yaw, 0)
    visitors?.frame(camera, yaw, dt)
    renderer.render(scene, camera)
    raf = requestAnimationFrame(frame)
  }
  function wake() {
    if (!raf && active && !disposed && !document.hidden) {
      previous = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }
  function blur() {
    keys.clear()
    drag = null
  }
  function lost(e) {
    e.preventDefault()
    api.setActive(false)
    onFailure()
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('pointerdown', pd)
  canvas.addEventListener('pointermove', mv)
  canvas.addEventListener('pointerup', pu)
  canvas.addEventListener('pointercancel', pu)
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', wake)
  const api = {
    go(id, force = false) {
      if (zone === id && !force) return
      zone = id
      const wing = id % 4
      if (id === -1) {
        camera.position.set(2.6, 2.1, 6.1)
        if (party && party.id !== 'h')
          camera.position.x -= Number(party.id.slice(1)) * 1.1
        yaw = 0.402
        pitch = 0.1
      } else {
        const [x, z] = places[wing]
        camera.position.set(x * 0.75, 2.1, z * 0.75)
        yaw = Math.atan2(-x, -z)
        if (party && party.id !== 'h') {
          const offset = [0, 1.1, -1.1, 2.2][Number(party.id.slice(1))]
          camera.position.x += Math.cos(yaw) * offset
          camera.position.z -= Math.sin(yaw) * offset
        }
        pitch = 0.1
      }
      if (party?.place.room === id)
        party.pose(camera.position.x, camera.position.z, yaw, true)
      wake()
    },
    restore(ids) {
      energy.forEach((ring, i) => {
        const done = ids.includes(era * 4 + i)
        ring.visible = done
        animated[i].restored = done
      })
    },
    move(code, down) {
      if (down) keys.add(code)
      else keys.delete(code)
    },
    setActive(value) {
      active = value
      blur()
      if (active) wake()
      else {
        cancelAnimationFrame(raf)
        raf = 0
      }
    },
    setReduced(v) {
      reduced = v
    },
    dispose() {
      disposed = true
      visitors?.dispose()
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', wake)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('pointerdown', pd)
      canvas.removeEventListener('pointermove', mv)
      canvas.removeEventListener('pointerup', pu)
      canvas.removeEventListener('pointercancel', pu)
      scene.traverse((o) => {
        if (o.geometry) geos.add(o.geometry)
      })
      geos.forEach((g) => g.dispose())
      textures.forEach((t) => t.dispose())
      materials.forEach((m) => m.dispose())
      pm.dispose()
      reflection.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
  api.go(room, true)
  return api
}
