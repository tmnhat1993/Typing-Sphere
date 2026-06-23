import { SPHERE_COUNT } from '../three/sphereField';
import type { AppState } from '../typing/typingEngine';

export class Hud {
  constructor(
    private readonly typingBox: HTMLElement,
    private readonly scorePanel: HTMLElement,
    private readonly status: HTMLElement,
    private readonly debugPanel: HTMLElement,
  ) {}

  render(state: AppState, activePulses: number, fps: number, debug = false): void {
    this.renderTypingText(state);
    this.renderScores(state);
    this.renderDebug(activePulses, fps, debug);
  }

  showStatus(message: string, tone: 'neutral' | 'correct' | 'wrong' = 'neutral'): void {
    this.status.textContent = message;
    this.status.classList.toggle('is-correct', tone === 'correct');
    this.status.classList.toggle('is-wrong', tone === 'wrong');
  }

  private renderTypingText(state: AppState): void {
    const chars = Array.from(state.currentText).map((char, index) => {
      const classes = ['char'];
      const charState = state.charStates[index];

      if (index === state.currentIndex) {
        classes.push('current');
      }

      if (charState !== 'pending') {
        classes.push(charState);
      }

      return `<span class="${classes.join(' ')}">${char === ' ' ? '&nbsp;' : escapeHtml(char)}</span>`;
    });

    this.typingBox.innerHTML = chars.join('');
    this.keepCurrentCharacterInView();
  }

  private renderScores(state: AppState): void {
    this.scorePanel.innerHTML = `
      <div class="score-section">
        <p class="score-heading">Current</p>
        <div class="score-row"><span>CPM</span><strong>${Math.round(state.currentCPM)}</strong></div>
        <div class="score-row"><span>WPM</span><strong>${Math.round(state.currentWPM)}</strong></div>
        <div class="score-row"><span>Accuracy</span><strong>${Math.round(state.accuracy)}%</strong></div>
        <div class="score-row"><span>Combo</span><strong>${state.combo}</strong></div>
      </div>
      <div class="score-section">
        <p class="score-heading">Best</p>
        <div class="score-row"><span>Best CPM</span><strong>${Math.round(state.bestCPM)}</strong></div>
        <div class="score-row"><span>Best WPM</span><strong>${Math.round(state.bestWPM)}</strong></div>
        <div class="score-row"><span>Last minute</span><strong>${Math.round(state.lastMinuteCPM)}</strong></div>
      </div>
    `;
  }

  private renderDebug(activePulses: number, fps: number, debug: boolean): void {
    this.debugPanel.classList.toggle('is-visible', debug);

    if (!debug) {
      return;
    }

    this.debugPanel.innerHTML = `
      FPS: ${Math.round(fps)}<br>
      Sphere count: ${SPHERE_COUNT}<br>
      Active pulses: ${activePulses}
    `;
  }

  private keepCurrentCharacterInView(): void {
    const current = this.typingBox.querySelector<HTMLElement>('.char.current');

    if (!current) {
      return;
    }

    const boxCenter = this.typingBox.clientWidth / 2;
    const targetScroll = current.offsetLeft - boxCenter + current.offsetWidth / 2;
    this.typingBox.scrollLeft = Math.max(0, targetScroll);
  }
}

function escapeHtml(value: string): string {
  const span = document.createElement('span');
  span.textContent = value;
  return span.innerHTML;
}
