import { generateTypingText } from './textGenerator';

const IGNORED_KEYS = new Set([
  'Shift',
  'Alt',
  'Control',
  'Meta',
  'CapsLock',
  'Tab',
  'Escape',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]);

const BEST_CPM_KEY = 'typingSphere.bestCPM';
const BEST_WPM_KEY = 'typingSphere.bestWPM';
const BEST_ACCURACY_KEY = 'typingSphere.bestAccuracy';
const BEST_COMBO_KEY = 'typingSphere.bestCombo';
const BEST_STATS_KEY = 'typingSphere.bestStatsSnapshot';
const HIGHSCORE_HISTORY_KEY = 'typingSphere.highscoreHistory';
const MAX_HIGHSCORE_HISTORY = 50;

export type KeyResult = {
  accepted: boolean;
  key: string;
  isCorrect: boolean;
  completedLine: boolean;
};

export type AppState = {
  sessionStartTime: number;
  minuteStartTime: number;
  totalKeyPresses: number;
  correctChars: number;
  wrongChars: number;
  correctCharsThisMinute: number;
  wrongCharsThisMinute: number;
  currentCPM: number;
  currentWPM: number;
  accuracy: number;
  lastMinuteCPM: number;
  bestCPM: number;
  bestWPM: number;
  bestAccuracy: number;
  bestCombo: number;
  highscoreHistory: PlayerStatsSnapshot[];
  lastHighscoreTrigger: string | null;
  combo: number;
  maxCombo: number;
  currentText: string;
  currentIndex: number;
  charStates: Array<'pending' | 'correct' | 'wrong'>;
  started: boolean;
};

export type PlayerStatsSnapshot = {
  recordedAt: string;
  trigger: string;
  currentCPM: number;
  currentWPM: number;
  accuracy: number;
  combo: number;
  maxCombo: number;
  totalKeyPresses: number;
  correctChars: number;
  wrongChars: number;
  lastMinuteCPM: number;
  bestCPM: number;
  bestWPM: number;
};

export class TypingEngine {
  state: AppState;

  constructor() {
    this.state = this.createInitialState();
  }

  reset(): AppState {
    this.state = this.createInitialState();
    return this.state;
  }

  handleKey(key: string, now = performance.now()): KeyResult {
    if (!this.shouldAcceptKey(key)) {
      return { accepted: false, key, isCorrect: false, completedLine: false };
    }

    if (!this.state.started) {
      this.state.started = true;
      this.state.sessionStartTime = now;
      this.state.minuteStartTime = now;
    }

    const target = this.state.currentText[this.state.currentIndex];
    const isCorrect = key.toLowerCase() === target;
    let completedLine = false;

    this.state.totalKeyPresses += 1;

    if (isCorrect) {
      this.state.correctChars += 1;
      this.state.correctCharsThisMinute += 1;
      this.state.combo += 1;
      this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
      this.state.charStates[this.state.currentIndex] = 'correct';
      this.state.currentIndex += 1;

      if (this.state.currentIndex >= this.state.currentText.length) {
        this.nextLine();
        completedLine = true;
      }
    } else {
      this.state.wrongChars += 1;
      this.state.wrongCharsThisMinute += 1;
      this.state.combo = 0;
      this.state.charStates[this.state.currentIndex] = 'wrong';
      this.state.currentIndex += 1;

      if (this.state.currentIndex >= this.state.currentText.length) {
        this.nextLine();
        completedLine = true;
      }
    }

    this.updateMetrics(now);
    return { accepted: true, key, isCorrect, completedLine };
  }

  updateMetrics(now = performance.now()): void {
    if (!this.state.started) {
      this.state.currentCPM = 0;
      this.state.currentWPM = 0;
      this.state.accuracy = 100;
      return;
    }

    const elapsedSeconds = Math.max((now - this.state.sessionStartTime) / 1000, 1);
    this.state.currentCPM = (this.state.correctChars / elapsedSeconds) * 60;
    this.state.currentWPM = this.state.currentCPM / 5;
    this.state.accuracy =
      this.state.totalKeyPresses === 0
        ? 100
        : (this.state.correctChars / this.state.totalKeyPresses) * 100;

    if (now - this.state.minuteStartTime >= 60_000) {
      const minuteCPM = this.state.correctCharsThisMinute;
      const minuteWPM = minuteCPM / 5;
      const isMinuteHighscore = minuteCPM > this.state.bestCPM || minuteWPM > this.state.bestWPM;

      this.state.lastMinuteCPM = minuteCPM;
      this.state.bestCPM = Math.max(this.state.bestCPM, minuteCPM);
      this.state.bestWPM = Math.max(this.state.bestWPM, minuteWPM);

      if (isMinuteHighscore) {
        this.saveHighscoreSnapshotIfNeeded('minuteCPM');
      }

      this.state.correctCharsThisMinute = 0;
      this.state.wrongCharsThisMinute = 0;
      this.state.minuteStartTime = now;

      localStorage.setItem(BEST_CPM_KEY, String(this.state.bestCPM));
      localStorage.setItem(BEST_WPM_KEY, String(this.state.bestWPM));
    }

    this.saveHighscoreSnapshotIfNeeded();
  }

  private nextLine(): void {
    this.state.currentText = generateTypingText();
    this.state.currentIndex = 0;
    this.state.charStates = Array.from({ length: this.state.currentText.length }, () => 'pending');
  }

  private shouldAcceptKey(key: string): boolean {
    return key.length === 1 && !IGNORED_KEYS.has(key);
  }

  private createInitialState(): AppState {
    const currentText = generateTypingText();
    const bestStatsSnapshot = this.readBestStatsSnapshot();
    const highscoreHistory = this.readHighscoreHistory();
    const bestCPM = Math.max(
      Number(localStorage.getItem(BEST_CPM_KEY) ?? 0),
      bestStatsSnapshot?.bestCPM ?? 0,
      bestStatsSnapshot?.currentCPM ?? 0,
    );
    const bestWPM = Math.max(
      Number(localStorage.getItem(BEST_WPM_KEY) ?? 0),
      bestStatsSnapshot?.bestWPM ?? 0,
      bestStatsSnapshot?.currentWPM ?? 0,
    );
    const bestAccuracy = Math.max(
      Number(localStorage.getItem(BEST_ACCURACY_KEY) ?? 0),
      bestStatsSnapshot?.accuracy ?? 0,
    );
    const bestCombo = Math.max(
      Number(localStorage.getItem(BEST_COMBO_KEY) ?? 0),
      bestStatsSnapshot?.maxCombo ?? 0,
    );
    const now = performance.now();

    return {
      sessionStartTime: now,
      minuteStartTime: now,
      totalKeyPresses: 0,
      correctChars: 0,
      wrongChars: 0,
      correctCharsThisMinute: 0,
      wrongCharsThisMinute: 0,
      currentCPM: 0,
      currentWPM: 0,
      accuracy: 100,
      lastMinuteCPM: 0,
      bestCPM: Number.isFinite(bestCPM) ? bestCPM : 0,
      bestWPM: Number.isFinite(bestWPM) ? bestWPM : 0,
      bestAccuracy: Number.isFinite(bestAccuracy) ? bestAccuracy : 0,
      bestCombo: Number.isFinite(bestCombo) ? bestCombo : 0,
      highscoreHistory,
      lastHighscoreTrigger: null,
      combo: 0,
      maxCombo: 0,
      currentText,
      currentIndex: 0,
      charStates: Array.from({ length: currentText.length }, () => 'pending'),
      started: false,
    };
  }

  private saveHighscoreSnapshotIfNeeded(forcedTrigger?: string): void {
    if (this.state.totalKeyPresses === 0) {
      return;
    }

    const trigger = forcedTrigger ?? this.getHighscoreTrigger();

    if (!trigger) {
      return;
    }

    const snapshot = this.createStatsSnapshot(trigger);
    this.state.bestCPM = Math.max(this.state.bestCPM, snapshot.currentCPM, snapshot.lastMinuteCPM);
    this.state.bestWPM = Math.max(this.state.bestWPM, snapshot.currentWPM, snapshot.bestWPM);
    this.state.bestAccuracy = Math.max(this.state.bestAccuracy, snapshot.accuracy);
    this.state.bestCombo = Math.max(this.state.bestCombo, snapshot.maxCombo);
    this.state.lastHighscoreTrigger = trigger;
    this.state.highscoreHistory = [snapshot, ...this.state.highscoreHistory].slice(
      0,
      MAX_HIGHSCORE_HISTORY,
    );

    localStorage.setItem(BEST_CPM_KEY, String(this.state.bestCPM));
    localStorage.setItem(BEST_WPM_KEY, String(this.state.bestWPM));
    localStorage.setItem(BEST_ACCURACY_KEY, String(this.state.bestAccuracy));
    localStorage.setItem(BEST_COMBO_KEY, String(this.state.bestCombo));
    localStorage.setItem(BEST_STATS_KEY, JSON.stringify(snapshot));
    localStorage.setItem(HIGHSCORE_HISTORY_KEY, JSON.stringify(this.state.highscoreHistory));
  }

  private getHighscoreTrigger(): string | null {
    if (this.state.currentCPM > this.state.bestCPM) {
      return 'CPM';
    }

    if (this.state.currentWPM > this.state.bestWPM) {
      return 'WPM';
    }

    if (this.state.totalKeyPresses >= 10 && this.state.accuracy > this.state.bestAccuracy) {
      return 'Accuracy';
    }

    if (this.state.maxCombo > this.state.bestCombo) {
      return 'Combo';
    }

    return null;
  }

  private createStatsSnapshot(trigger: string): PlayerStatsSnapshot {
    return {
      recordedAt: new Date().toISOString(),
      trigger,
      currentCPM: Math.round(this.state.currentCPM),
      currentWPM: Math.round(this.state.currentWPM),
      accuracy: Math.round(this.state.accuracy),
      combo: this.state.combo,
      maxCombo: this.state.maxCombo,
      totalKeyPresses: this.state.totalKeyPresses,
      correctChars: this.state.correctChars,
      wrongChars: this.state.wrongChars,
      lastMinuteCPM: Math.round(this.state.lastMinuteCPM),
      bestCPM: Math.round(Math.max(this.state.bestCPM, this.state.currentCPM)),
      bestWPM: Math.round(Math.max(this.state.bestWPM, this.state.currentWPM)),
    };
  }

  private readBestStatsSnapshot(): PlayerStatsSnapshot | null {
    try {
      const rawSnapshot = localStorage.getItem(BEST_STATS_KEY);
      return rawSnapshot ? (JSON.parse(rawSnapshot) as PlayerStatsSnapshot) : null;
    } catch {
      return null;
    }
  }

  private readHighscoreHistory(): PlayerStatsSnapshot[] {
    try {
      const rawHistory = localStorage.getItem(HIGHSCORE_HISTORY_KEY);
      const parsedHistory = rawHistory ? (JSON.parse(rawHistory) as PlayerStatsSnapshot[]) : [];
      return Array.isArray(parsedHistory) ? parsedHistory.slice(0, MAX_HIGHSCORE_HISTORY) : [];
    } catch {
      return [];
    }
  }
}
