import * as THREE from 'three'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const files = import.meta.glob('../chronos/sculptures/*', {
  query: '?raw',
  import: 'default',
})
const collection = [
  'kepler_space_telescope',
  'cancer_immunotherapy',
  'cryptocurrency_ledger',
  'iphone_first_generation',
  'neural_ai_network',
  'fusion_ignition_tokamak',
  'cancer_vaccine',
  'black_hole_accretion',
  'translation_earbuds',
  'fully_electric_city',
  'precision_cancer_therapy',
  'permanent_moonbase',
  'rsa_encryption_breach',
  'metaverse_vr_gateway',
  'brain_integrated_chip',
  'quantum_computer_dilution_fridge',
]
export async function sculpture(id) {
  const folder = '../chronos/sculptures/'
  const period = ['2006-2016', '2017-2026', '2027-2036', '2037-2046'][
    Math.floor(id / 4)
  ]
  const [obj, mtl] = await Promise.all([
    files[folder + collection[id] + '.obj'](),
    files[folder + period + 'Materials.mtl'](),
  ])
  const palette = new MTLLoader().parse(mtl, '')
  const raw = new OBJLoader().setMaterials(palette).parse(obj)
  const group = new THREE.Group(),
    buckets = new Map()
  for (const part of raw.children) {
    if (!part.isMesh || Array.isArray(part.material)) {
      group.add(part.clone())
      continue
    }
    if (!buckets.has(part.material)) buckets.set(part.material, [])
    buckets.get(part.material).push(part.geometry)
  }
  for (const [material, parts] of buckets) {
    group.add(new THREE.Mesh(mergeGeometries(parts), material))
    parts.forEach((geometry) => geometry.dispose())
  }
  const box = new THREE.Box3().setFromObject(group)
  const size = box.getSize(new THREE.Vector3())
  const scale = 3.5 / Math.max(size.x, size.y, size.z)
  group.scale.setScalar(scale)
  group.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale)
  return group
}
