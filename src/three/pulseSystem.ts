import * as THREE from 'three';
import type { ParticleSphere } from './sphereField';

const MAGNITUDE_BOOST = 1.5;
const MAGNITUDE_REDUCTION = 0.14;
const LAYER_DISTANCE = 0.62;
const LAYER_STAGGER_SECONDS = 0.25;
const MIN_WAVE_LAYERS = 8;
const MAX_WAVE_LAYERS = 8;
const LAYER_ANIMATION_SECONDS = 0.7;
const LAYER_MAGNITUDE_DROP = 0.15;
const IMMEDIATE_NEIGHBOR_DISTANCE = 0.64;
const DISPERSION_DISTANCE = 4.5;
const DISPERSION_DURATION_SECONDS = 1;

type PulseArgs = {
  key: string;
  isCorrect: boolean;
  combo: number;
};

type PulseWave = {
  origin: THREE.Vector3;
  magnitude: number;
  layerDistance: number;
  layerStagger: number;
  maxLayers: number;
  isCorrect: boolean;
};

type YoyoPulse = {
  sphereIndex: number;
  startTime: number;
  duration: number;
  magnitude: number;
  isCorrect: boolean;
};

export class PulseSystem {
  private keyPressCount = 0;
  private activePulseCount = 0;
  private energyLevel = 0;
  private elapsedTime = 0;
  private dispersionFrom = 0;
  private dispersionTarget = 0;
  private dispersionStartTime = 0;
  private waves: PulseWave[] = [];
  private yoyoPulses: YoyoPulse[] = [];

  constructor(private readonly particles: ParticleSphere[]) {}

  get activePulses(): number {
    return this.activePulseCount + this.waves.length + this.yoyoPulses.length;
  }

  setEnergy(level: number): void {
    this.energyLevel = THREE.MathUtils.clamp(level, 0, 1);
  }

  setDispersed(isDispersed: boolean): void {
    this.dispersionFrom = this.getDispersionProgress();
    this.dispersionTarget = isDispersed ? 1 : 0;
    this.dispersionStartTime = this.elapsedTime;
  }

  get dispersionProgress(): number {
    return this.getDispersionProgress();
  }

  trigger({ isCorrect, combo }: PulseArgs): void {
    const mainIndex = this.keyPressCount % this.particles.length;
    const mainSphere = this.particles[mainIndex];
    const comboBoost = Math.min(combo * 0.01, 0.25);
    const magnitudeScale = MAGNITUDE_BOOST * MAGNITUDE_REDUCTION;
    const mainMagnitude = ((isCorrect ? 0.45 : 0.25) + comboBoost) * magnitudeScale;
    const waveMagnitude = ((isCorrect ? 0.2 : 0.12) + comboBoost * 0.32) * magnitudeScale;

    this.keyPressCount += 1;
    this.scheduleYoyoPulse(mainSphere.index, mainMagnitude, 0, isCorrect);
    this.pulseImmediateNeighbors(mainSphere, mainMagnitude, isCorrect);
    this.waves.push({
      origin: mainSphere.basePosition.clone(),
      magnitude: waveMagnitude,
      layerDistance: LAYER_DISTANCE,
      layerStagger: LAYER_STAGGER_SECONDS,
      maxLayers: MAX_WAVE_LAYERS,
      isCorrect,
    });
  }

  update(delta: number): void {
    this.activePulseCount = 0;
    this.elapsedTime += delta;
    this.updateWaves(delta);
    const yoyoOffsets = this.collectYoyoOffsets();

    for (const sphere of this.particles) {
      sphere.currentOffset = yoyoOffsets[sphere.index] ?? 0;
      sphere.currentOffset = THREE.MathUtils.clamp(sphere.currentOffset, -0.24, 1.24);
      sphere.jitter *= 0.9;

      if (Math.abs(sphere.currentOffset) > 0.01) {
        this.activePulseCount += 1;
      }

      const energyMotion = 1 + this.energyLevel * 0.55;
      const jitterVector = new THREE.Vector3(
        Math.sin(performance.now() * 0.026 + sphere.index) * sphere.jitter * energyMotion,
        Math.cos(performance.now() * 0.021 + sphere.index) * sphere.jitter * energyMotion,
        0,
      );
      const visibleOffset = sphere.currentOffset * energyMotion;
      const dispersionOffset = this.getDispersionProgress() * DISPERSION_DISTANCE;

      sphere.mesh.position.copy(
        sphere.basePosition
          .clone()
          .add(sphere.direction.clone().multiplyScalar(visibleOffset + dispersionOffset))
          .add(jitterVector),
      );

      const pulseScale = 1 + Math.max(0, visibleOffset) * 0.46;
      sphere.mesh.scale.setScalar(pulseScale);
    }
  }

  private pulseImmediateNeighbors(
    mainSphere: ParticleSphere,
    mainMagnitude: number,
    isCorrect: boolean,
  ): void {
    for (const sphere of this.particles) {
      if (sphere.index === mainSphere.index) {
        continue;
      }

      const distance = sphere.basePosition.distanceTo(mainSphere.basePosition);
      const layer = Math.ceil(distance / IMMEDIATE_NEIGHBOR_DISTANCE);
      const magnitudeMultiplier = getLayerMagnitudeMultiplier(layer);

      if (magnitudeMultiplier <= 0) {
        continue;
      }

      const magnitude = mainMagnitude * magnitudeMultiplier;
      this.scheduleYoyoPulse(sphere.index, magnitude, 0, isCorrect);

      if (!isCorrect) {
        sphere.jitter += 0.035 * magnitudeMultiplier;
      }
    }
  }

  private updateWaves(_delta: number): void {
    const pendingWaves = this.waves;
    this.waves = [];

    for (const wave of pendingWaves) {
      this.scheduleWaveLayer(wave);
    }
  }

  private scheduleWaveLayer(wave: PulseWave): void {
    for (const sphere of this.particles) {
      const distanceFromOrigin = sphere.basePosition.distanceTo(wave.origin);
      const rawLayer = Math.floor(distanceFromOrigin / wave.layerDistance);
      const layer = Math.min(rawLayer, wave.maxLayers);
      const magnitudeMultiplier = getLayerMagnitudeMultiplier(layer);

      if (magnitudeMultiplier <= 0) {
        continue;
      }

      const correctnessTexture = wave.isCorrect ? 1 : 0.74;
      const magnitude = wave.magnitude * magnitudeMultiplier * correctnessTexture;
      const delay = layer * wave.layerStagger;

      this.scheduleYoyoPulse(sphere.index, magnitude, delay, wave.isCorrect);
    }

  }

  private scheduleYoyoPulse(
    sphereIndex: number,
    magnitude: number,
    delay: number,
    isCorrect: boolean,
  ): void {
    this.yoyoPulses.push({
      sphereIndex,
      startTime: this.elapsedTime + delay,
      duration: LAYER_ANIMATION_SECONDS,
      magnitude,
      isCorrect,
    });
  }

  private collectYoyoOffsets(): number[] {
    const offsets: number[] = [];

    this.yoyoPulses = this.yoyoPulses.filter((pulse) => {
      const progress = (this.elapsedTime - pulse.startTime) / pulse.duration;

      if (progress < 0) {
        return true;
      }

      if (progress > 1) {
        return false;
      }

      const offset = Math.sin(progress * Math.PI) * pulse.magnitude;
      offsets[pulse.sphereIndex] = (offsets[pulse.sphereIndex] ?? 0) + offset;

      if (!pulse.isCorrect && progress > 0.15 && progress < 0.85) {
        this.particles[pulse.sphereIndex].jitter += 0.0015;
      }

      return true;
    });

    return offsets;
  }

  private getDispersionProgress(): number {
    if (this.dispersionFrom === this.dispersionTarget) {
      return this.dispersionTarget;
    }

    const elapsed = this.elapsedTime - this.dispersionStartTime;
    const progress = THREE.MathUtils.clamp(elapsed / DISPERSION_DURATION_SECONDS, 0, 1);
    const easedProgress = 1 - Math.pow(1 - progress, 3);
    return THREE.MathUtils.lerp(this.dispersionFrom, this.dispersionTarget, easedProgress);
  }
}

function getLayerMagnitudeMultiplier(layer: number): number {
  return Math.max(0, 1 - layer * LAYER_MAGNITUDE_DROP);
}
