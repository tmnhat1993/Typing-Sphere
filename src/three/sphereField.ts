import * as THREE from 'three';

export const SPHERE_COUNT = 400;
const BIG_RADIUS = 3.05;
const SMALL_RADIUS = 0.055;

export type ParticleSphere = {
  index: number;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  basePosition: THREE.Vector3;
  direction: THREE.Vector3;
  currentOffset: number;
  velocity: number;
  jitter: number;
};

export function createSphereField(): {
  group: THREE.Group;
  particles: ParticleSphere[];
  materials: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  const geometry = new THREE.SphereGeometry(SMALL_RADIUS, 20, 20);
  const baseMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#bdeeff'),
    emissive: new THREE.Color('#1a8dff'),
    emissiveIntensity: 0.52,
    opacity: 1,
    transparent: true,
    roughness: 0.28,
    metalness: 0.18,
  });
  const points = createFibonacciSpherePoints(SPHERE_COUNT, BIG_RADIUS);

  const materials: THREE.MeshStandardMaterial[] = [];
  const particles = points.map((basePosition, index) => {
    const material = baseMaterial.clone();
    const mesh = new THREE.Mesh(geometry, material);
    const direction = basePosition.clone().normalize();

    materials.push(material);
    mesh.position.copy(basePosition);
    mesh.userData.baseScale = 1;
    group.add(mesh);

    return {
      index,
      mesh,
      material,
      basePosition,
      direction,
      currentOffset: 0,
      velocity: 0,
      jitter: 0,
    };
  });

  baseMaterial.dispose();

  return { group, particles, materials };
}

function createFibonacciSpherePoints(count: number, radius: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;

    points.push(new THREE.Vector3(x, y, z).multiplyScalar(radius));
  }

  return points;
}
