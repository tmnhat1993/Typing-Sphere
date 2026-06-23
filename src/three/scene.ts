import * as THREE from 'three';
import { createSphereField } from './sphereField';
import { PulseSystem } from './pulseSystem';

export type SceneController = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sphereGroup: THREE.Group;
  pulseSystem: PulseSystem;
  setPerformance: (cpm: number, accuracy: number) => void;
  setDispersed: (isDispersed: boolean) => void;
  update: (delta: number) => void;
  resize: () => void;
  dispose: () => void;
};

export function createScene(canvas: HTMLCanvasElement): SceneController {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const { group: sphereGroup, particles, materials } = createSphereField();
  const pulseSystem = new PulseSystem(particles);
  const speedColor = new THREE.Color();
  const speedEmissive = new THREE.Color();
  const shadedColor = new THREE.Color();
  const shadedEmissive = new THREE.Color();
  const particleWorldPosition = new THREE.Vector3();

  camera.position.set(0, 0, 11.5);
  camera.lookAt(0, 0, 0);

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene.add(sphereGroup);
  scene.add(new THREE.AmbientLight('#8fb7ff', 0.52));

  const directionalLight = new THREE.DirectionalLight('#dff7ff', 2.2);
  directionalLight.position.set(3, 4, 6);
  scene.add(directionalLight);

  const pointLight = new THREE.PointLight('#8fffd2', 1.8, 16);
  pointLight.position.set(0, 0.6, 4);
  scene.add(pointLight);

  let normalizedCPM = 0;
  let normalizedAccuracy = 1;

  return {
    renderer,
    scene,
    camera,
    sphereGroup,
    pulseSystem,
    setPerformance(cpm: number, accuracy: number) {
      normalizedCPM = THREE.MathUtils.clamp(cpm / 360, 0, 1);
      normalizedAccuracy = THREE.MathUtils.clamp(accuracy / 100, 0, 1);
    },
    setDispersed(isDispersed: boolean) {
      pulseSystem.setDispersed(isDispersed);
    },
    update(delta: number) {
      const rotationBoost = normalizedCPM * 0.25;
      const energyShake = Math.sin(performance.now() * 0.009) * normalizedCPM * 0.055;
      const hue =
        normalizedCPM < 0.5
          ? THREE.MathUtils.lerp(0.54, 0.14, normalizedCPM / 0.5)
          : THREE.MathUtils.lerp(0.14, 0.0, (normalizedCPM - 0.5) / 0.5);
      const saturation = 0.72 + normalizedCPM * 0.22;
      const lightness = 0.72 - normalizedCPM * 0.2;

      speedColor.setHSL(hue, saturation, lightness);
      speedEmissive.setHSL(hue, 0.92, 0.44);

      sphereGroup.rotation.y += delta * (0.18 + rotationBoost);
      sphereGroup.rotation.x += delta * (0.05 + rotationBoost * 0.35);
      sphereGroup.position.set(
        Math.sin(performance.now() * 0.004) * normalizedCPM * 0.12,
        energyShake,
        Math.cos(performance.now() * 0.003) * normalizedCPM * 0.1,
      );
      sphereGroup.scale.setScalar(1 + normalizedCPM * 0.06);
      for (const particle of particles) {
        particle.mesh.getWorldPosition(particleWorldPosition);

        const distanceToCamera = particleWorldPosition.distanceTo(camera.position);
        const farFactor = THREE.MathUtils.clamp((distanceToCamera - 9.2) / 5.2, 0, 1);
        const colorShade = THREE.MathUtils.lerp(1, 0.42, farFactor);
        const emissiveShade = THREE.MathUtils.lerp(1, 0.34, farFactor);

        shadedColor.copy(speedColor).multiplyScalar(colorShade);
        shadedEmissive.copy(speedEmissive).multiplyScalar(emissiveShade);
        particle.material.color.copy(shadedColor);
        particle.material.emissive.copy(shadedEmissive);
        particle.material.emissiveIntensity =
          0.48 + normalizedCPM * 1.05 + normalizedAccuracy * 0.14;
        particle.material.opacity = THREE.MathUtils.lerp(
          1,
          0.25,
          pulseSystem.dispersionProgress,
        );
      }

      pointLight.color.copy(speedEmissive);
      pointLight.intensity = 1.45 + normalizedCPM * 2.1;
      pulseSystem.setEnergy(normalizedCPM);
      pulseSystem.update(delta);
      renderer.render(scene, camera);
    },
    resize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    },
    dispose() {
      renderer.dispose();
      materials.forEach((material) => {
        material.dispose();
      });
      particles.forEach((particle) => {
        particle.mesh.geometry.dispose();
      });
    },
  };
}
