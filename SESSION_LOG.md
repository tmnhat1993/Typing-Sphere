# Typing Orbit Session Log

## Current State

- Project: Vite + TypeScript + Three.js typing visualizer.
- Dev server used in this session: `http://127.0.0.1:5174/`.
- Main app entry: `src/main.ts`.
- Visual system:
  - `SPHERE_COUNT = 400` in `src/three/sphereField.ts`.
  - Fibonacci sphere distribution.
  - Large sphere radius: `3.05`.
  - Camera position: `(0, 0, 11.5)`.
  - Per-sphere materials are used so distance/depth shading can darken farther particles.
- Typing content:
  - Uses English words instead of random characters.
  - Static pool has `1034` common English words in `src/typing/wordPool.ts`.
  - `generateTypingText()` creates `8-12` words per line.
  - Typing box must not wrap lines or break words.
  - Current CSS uses `white-space: nowrap`, `word-break: keep-all`, hidden scrollbar, and auto-scrolls to the current character.
  - Wrong keystrokes mark the current character red and still advance to the next character.
  - Mobile support:
    - `#mobile-input` is a hidden input used to open the virtual keyboard.
    - Tapping the typing box or status focuses the hidden input.
    - Mobile input events feed the same typing pipeline as desktop keydown.
    - Mobile layout uses compact HUD, safe-area bottom controls, and single-line typing.
- Stats modal:
  - Button: `#explore-button` with label `Khám phá chỉ số`.
  - Modal: `#stats-modal`.
  - Opening sequence: sphere cluster starts dispersing, then modal fades/zooms in after `0.3s`.
  - Closing the modal fades the popup out and retracts sphere dispersion at the same time over `1s`; the explore button is temporarily disabled during retract.
  - After retract, typing input and normal pulse animation continue as before.
- Reset confirmation:
  - The Reset button opens `#reset-confirm-modal` instead of resetting immediately.
  - Reset confirm uses the same sphere dispersion/modal timing as the stats modal: popup appears after `0.3s`.
  - Cancel closes the modal and retracts spheres without clearing data.
  - Confirm clears localStorage, resets the typing engine/HUD, closes the modal, and retracts spheres over `1s`.
- Highscore persistence:
  - Every time a player reaches a new highscore for CPM, WPM, accuracy, combo, or minute CPM, the app stores a full stats snapshot.
  - Latest snapshot key: `typingSphere.bestStatsSnapshot`.
  - History key: `typingSphere.highscoreHistory`, capped at `50` records.
  - Separate best-value keys are also stored for CPM, WPM, accuracy, and combo.

## Visual Behavior

- Sphere cluster rotates continuously.
- CPM affects color and motion:
  - Low speed: cyan.
  - Medium speed: yellow.
  - High speed: red.
  - Higher speed also increases group motion and particle displacement.
- Depth shading:
  - Particles closer to camera keep the current color/brightness.
  - Particles farther from camera are darkened via per-particle material updates.
- Explore dispersion:
  - Implemented in `PulseSystem.setDispersed()`.
  - Each particle moves outward along its own center-to-particle direction.
  - Duration: `1s`.
  - Distance: `4.5`.
  - Particle opacity fades toward `0.25` as dispersion reaches full strength, then returns to `1` on retract.
  - Easing: cubic ease-out.
- Pulse behavior:
  - Each keypress picks a main sphere by keypress count modulo sphere count.
  - Input response now uses deterministic yoyo pulses instead of free spring velocity.
  - Each yoyo pulse moves outward and returns to base position in `0.7s` via `sin(progress * PI)`.
  - Main sphere reacts at `100%`.
  - Immediate neighbor cascade:
    - Overall magnitude is reduced by `80%` from the previous value using `MAGNITUDE_REDUCTION = 0.14`.
    - Each layer after the main sphere drops by `15%` of main magnitude.
    - Pattern: layer 0 `100%`, layer 1 `85%`, layer 2 `70%`, layer 3 `55%`, layer 4 `40%`, layer 5 `25%`, layer 6 `10%`, then `0%`.
  - Layered wave remains active:
    - At least `8` staggered layers.
    - Max configured layers: `8`.
    - Layer stagger: `0.25s`.
    - Each layer animation window is `0.7s`.
    - Delayed wave layers are scheduled as yoyo pulses, so every affected sphere returns exactly to its base position.

## Important Files

- `src/three/sphereField.ts`: sphere count, radius, particle materials.
- `src/three/pulseSystem.ts`: immediate neighbor cascade and layered wave animation.
- `src/three/scene.ts`: camera, lighting, color ramp, depth shading, speed-based motion.
- `src/typing/textGenerator.ts`: word-based line generation.
- `src/typing/wordPool.ts`: static English word pool.
- `src/ui/hud.ts`: HUD rendering and current-character auto-scroll.
- `src/style.css`: layout, no-wrap typing box, HUD styling.

## Verification Already Run

- `pnpm run build` passed after each major change.
- Browser smoke tests via Playwright passed without runtime errors.
- Recent verification screenshots:
  - `verification-400-spheres.png`
  - `verification-neighbor-cascade.png`
  - `verification-layered-wave.png`
  - `verification-depth-shading.png`

## Notes For Future Sessions

- The project is not a git repository.
- Use bundled runtime paths if needed:
  - pnpm: `/Users/nhattran/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/pnpm`
  - node: `/Users/nhattran/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node`
- Existing dev server may still be running on port `5174` because `5173` was already occupied.
- Keep the typing box single-line unless the user explicitly asks otherwise.
