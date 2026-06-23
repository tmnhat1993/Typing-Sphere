# Typing Orbit

A Vite + TypeScript + Three.js typing visualizer with a reactive particle sphere, typing metrics, highscore persistence, and modal stat exploration.

## Local Development

```bash
pnpm install
pnpm run dev
```

## Build

```bash
pnpm run build
```

The production build is emitted to `dist/`.

## GitHub Pages

This repo includes a GitHub Actions workflow that builds the Vite app and deploys `dist/` to GitHub Pages.

After pushing to GitHub:

1. Open the repository on GitHub.
2. Go to `Settings` → `Pages`.
3. Set `Build and deployment` source to `GitHub Actions`.
4. Push to `main`; the workflow will deploy automatically.

