import './style.css';
import { createScene } from './three/scene';
import { TypingEngine } from './typing/typingEngine';
import { Hud } from './ui/hud';

const DEBUG = false;

const canvas = document.querySelector<HTMLCanvasElement>('#scene');
const typingBox = document.querySelector<HTMLElement>('#typing-box');
const scorePanel = document.querySelector<HTMLElement>('#score-panel');
const typingStatus = document.querySelector<HTMLElement>('#typing-status');
const debugPanel = document.querySelector<HTMLElement>('#debug-panel');
const resetButton = document.querySelector<HTMLButtonElement>('#reset-button');
const exploreButton = document.querySelector<HTMLButtonElement>('#explore-button');
const statsModal = document.querySelector<HTMLElement>('#stats-modal');
const statsModalContent = document.querySelector<HTMLElement>('#stats-modal-content');
const resetConfirmModal = document.querySelector<HTMLElement>('#reset-confirm-modal');
const confirmResetButton = document.querySelector<HTMLButtonElement>('#confirm-reset-button');
const mobileInput = document.querySelector<HTMLInputElement>('#mobile-input');

if (
  !canvas ||
  !typingBox ||
  !scorePanel ||
  !typingStatus ||
  !debugPanel ||
  !resetButton ||
  !exploreButton ||
  !statsModal ||
  !statsModalContent ||
  !resetConfirmModal ||
  !confirmResetButton ||
  !mobileInput
) {
  throw new Error('Typing Orbit failed to find required DOM nodes.');
}

const exploreButtonEl = exploreButton;
const statsModalEl = statsModal;
const statsModalContentEl = statsModalContent;
const resetButtonEl = resetButton;
const resetConfirmModalEl = resetConfirmModal;
const confirmResetButtonEl = confirmResetButton;
const mobileInputEl = mobileInput;
const sceneController = createScene(canvas);
const typingEngine = new TypingEngine();
const hud = new Hud(typingBox, scorePanel, typingStatus, debugPanel);

let lastFrame = performance.now();
let fps = 60;
let hiddenAt: number | null = null;
let isStatsModalOpen = false;
let isStatsModalAnimating = false;
let isResetModalOpen = false;
let isResetModalAnimating = false;

hud.render(typingEngine.state, sceneController.pulseSystem.activePulses, fps, DEBUG);

window.addEventListener('resize', sceneController.resize);

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isResetModalOpen) {
    closeResetModal();
    return;
  }

  if (event.key === 'Escape' && isStatsModalOpen) {
    closeStatsModal();
    return;
  }

  if (isStatsModalOpen || isResetModalOpen) {
    return;
  }

  if (event.key.length !== 1) {
    return;
  }

  if (event.target === mobileInputEl) {
    return;
  }

  event.preventDefault();
  processTypedKey(event.key);
});

mobileInputEl.addEventListener('input', () => {
  if (isStatsModalOpen || isResetModalOpen) {
    mobileInputEl.value = '';
    return;
  }

  const inputValue = mobileInputEl.value;
  mobileInputEl.value = '';

  for (const key of Array.from(inputValue)) {
    processTypedKey(key);
  }
});

typingBox.addEventListener('pointerdown', () => {
  focusMobileInput();
});

typingStatus.addEventListener('pointerdown', () => {
  focusMobileInput();
});

resetButtonEl.addEventListener('click', () => {
  openResetModal();
});

exploreButtonEl.addEventListener('click', () => {
  openStatsModal();
});

statsModalEl.addEventListener('click', (event) => {
  const target = event.target as HTMLElement | null;

  if (target?.hasAttribute('data-close-modal')) {
    closeStatsModal();
  }
});

resetConfirmModalEl.addEventListener('click', (event) => {
  const target = event.target as HTMLElement | null;

  if (target?.hasAttribute('data-close-reset-modal')) {
    closeResetModal();
  }
});

confirmResetButtonEl.addEventListener('click', () => {
  confirmResetEverything();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = performance.now();
    return;
  }

  if (hiddenAt !== null) {
    const pauseDuration = performance.now() - hiddenAt;
    typingEngine.state.sessionStartTime += pauseDuration;
    typingEngine.state.minuteStartTime += pauseDuration;
    hiddenAt = null;
  }
});

function animate(now: number): void {
  const delta = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  fps = 1 / Math.max(delta, 0.001);

  typingEngine.updateMetrics(now);
  sceneController.setPerformance(typingEngine.state.currentCPM, typingEngine.state.accuracy);
  sceneController.update(delta);
  hud.render(typingEngine.state, sceneController.pulseSystem.activePulses, fps, DEBUG);

  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);

function processTypedKey(key: string): void {
  const result = typingEngine.handleKey(key);

  if (!result.accepted) {
    return;
  }

  sceneController.pulseSystem.trigger({
    key: result.key,
    isCorrect: result.isCorrect,
    combo: typingEngine.state.combo,
  });

  if (result.completedLine) {
    hud.showStatus('New line loaded.', 'correct');
  } else if (result.isCorrect) {
    hud.showStatus(`Correct - combo ${typingEngine.state.combo}`, 'correct');
  } else {
    hud.showStatus('Wrong key - keep going.', 'wrong');
  }

  hud.render(typingEngine.state, sceneController.pulseSystem.activePulses, fps, DEBUG);
}

function focusMobileInput(): void {
  if (isStatsModalOpen || isResetModalOpen) {
    return;
  }

  mobileInputEl.focus({ preventScroll: true });
}

function openStatsModal(): void {
  if (isStatsModalOpen || isStatsModalAnimating || isResetModalOpen || isResetModalAnimating) {
    return;
  }

  isStatsModalAnimating = true;
  exploreButtonEl.disabled = true;
  resetButtonEl.disabled = true;
  renderStatsModal();
  sceneController.setDispersed(true);

  window.setTimeout(() => {
    statsModalEl.hidden = false;
    isStatsModalOpen = true;
    isStatsModalAnimating = false;
    exploreButtonEl.disabled = false;
    resetButtonEl.disabled = false;
    requestAnimationFrame(() => {
      statsModalEl.classList.add('is-open');
    });
  }, 300);
}

function closeStatsModal(): void {
  if (!isStatsModalOpen) {
    return;
  }

  isStatsModalAnimating = true;
  exploreButtonEl.disabled = true;
  resetButtonEl.disabled = true;
  statsModalEl.classList.remove('is-open');
  isStatsModalOpen = false;
  sceneController.setDispersed(false);

  window.setTimeout(() => {
    statsModalEl.hidden = true;
    isStatsModalAnimating = false;
    exploreButtonEl.disabled = false;
    resetButtonEl.disabled = false;
  }, 1000);
}

function openResetModal(): void {
  if (isResetModalOpen || isResetModalAnimating || isStatsModalOpen || isStatsModalAnimating) {
    return;
  }

  isResetModalAnimating = true;
  exploreButtonEl.disabled = true;
  resetButtonEl.disabled = true;
  sceneController.setDispersed(true);

  window.setTimeout(() => {
    resetConfirmModalEl.hidden = false;
    isResetModalOpen = true;
    isResetModalAnimating = false;
    exploreButtonEl.disabled = false;
    resetButtonEl.disabled = false;
    requestAnimationFrame(() => {
      resetConfirmModalEl.classList.add('is-open');
    });
  }, 300);
}

function closeResetModal(): void {
  if (!isResetModalOpen) {
    return;
  }

  isResetModalAnimating = true;
  exploreButtonEl.disabled = true;
  resetButtonEl.disabled = true;
  resetConfirmModalEl.classList.remove('is-open');
  isResetModalOpen = false;
  sceneController.setDispersed(false);

  window.setTimeout(() => {
    resetConfirmModalEl.hidden = true;
    isResetModalAnimating = false;
    exploreButtonEl.disabled = false;
    resetButtonEl.disabled = false;
  }, 1000);
}

function confirmResetEverything(): void {
  localStorage.clear();
  typingEngine.reset();
  hud.showStatus('Start typing to begin.');
  hud.render(typingEngine.state, sceneController.pulseSystem.activePulses, fps, DEBUG);
  closeResetModal();
}

function renderStatsModal(): void {
  const state = typingEngine.state;
  const consistency =
    state.maxCombo === 0 ? 0 : Math.min(100, (state.combo / Math.max(state.maxCombo, 1)) * 100);
  const totalChars = state.correctChars + state.wrongChars;
  const profile = getPlayerProfile(state.currentCPM, state.accuracy, state.maxCombo);

  statsModalContentEl.innerHTML = `
    <div class="stats-grid">
      ${renderStatTile('CPM', Math.round(state.currentCPM))}
      ${renderStatTile('WPM', Math.round(state.currentWPM))}
      ${renderStatTile('Accuracy', `${Math.round(state.accuracy)}%`)}
      ${renderStatTile('Max Combo', state.maxCombo)}
      ${renderStatTile('Typed', totalChars)}
      ${renderStatTile('Best CPM', Math.round(state.bestCPM))}
      ${renderStatTile('Best Accuracy', `${Math.round(state.bestAccuracy)}%`)}
      ${renderStatTile('Best Combo', state.bestCombo)}
    </div>
    <div class="stat-summary">
      <span>Profile</span>
      ${profile}
    </div>
    <div class="stat-summary">
      <span>Latest Highscore</span>
      ${renderLatestHighscore()}
    </div>
    <div class="stat-summary">
      <span>Control</span>
      Rhythm stability ${Math.round(consistency)}%. Last minute ${Math.round(
        state.lastMinuteCPM,
      )} CPM.
    </div>
  `;
}

function renderLatestHighscore(): string {
  const latest = typingEngine.state.highscoreHistory[0];

  if (!latest) {
    return 'No saved highscore yet. Keep typing to set your first record.';
  }

  return `
    <div class="record-line">
      <strong>${latest.trigger}</strong>
      <span>${latest.currentCPM} CPM · ${latest.currentWPM} WPM · ${latest.accuracy}% accuracy · ${latest.maxCombo} combo</span>
    </div>
  `;
}

function renderStatTile(label: string, value: string | number): string {
  return `
    <div class="stat-tile">
      <span>${label}</span>
      <strong>${value}</strong>
    </div>
  `;
}

function getPlayerProfile(cpm: number, accuracy: number, maxCombo: number): string {
  if (cpm === 0) {
    return 'No active sample yet. Start typing to let the orbit read your rhythm.';
  }

  if (accuracy >= 96 && cpm >= 280) {
    return `Fast and clean. Your orbit shows strong speed with a ${maxCombo} max combo.`;
  }

  if (accuracy >= 94) {
    return `Controlled and accurate. Your ${maxCombo} max combo points to steady rhythm.`;
  }

  if (cpm >= 260) {
    return `High energy typing. Speed is strong; accuracy is the next upgrade path.`;
  }

  return `Building momentum. Keep the flow steady and let accuracy pull speed upward.`;
}
