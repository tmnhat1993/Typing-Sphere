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

This repo supports both GitHub Actions deploys and branch-folder deploys.

Recommended GitHub Actions setup:

1. Open the repository on GitHub.
2. Go to `Settings` → `Pages`.
3. Set `Build and deployment` source to `GitHub Actions`.
4. Push to `main`; the workflow will deploy automatically.

If you use `Deploy from a branch`, choose:

- Branch: `main`
- Folder: `/docs`

Do not deploy from `main /root`, because the root `index.html` is the Vite source entry and references `/src/main.ts`.

To update the committed `/docs` build:

```bash
pnpm run build:pages
```

