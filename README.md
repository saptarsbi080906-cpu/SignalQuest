# SignalQuest

A pure client-side game-style web app for learning **Signals and Systems** from basics to advanced by clearing interactive visual puzzles across six worlds.

## Current Status: Phase 1 Complete

Phase 1 delivers the core foundation ready for testing:
- React + Vite + TypeScript + Tailwind CSS v4 (dark mode by default)
- React Router navigation (`/`, `/map`, `/level/:levelId`, `/sandbox`, `/badges`, `/settings`)
- Winding-path **World Map** covering all 6 worlds (33 levels total, each ending with a Boss Level)
- Reusable **Level Engine** with the full loop:
  1. Mini-lesson (under 100 words + KaTeX formula, skippable)
  2. Interactive challenge (`MatchWavePuzzle` & timed `QuickQuizPuzzle` live in Phase 1; preview cards for upcoming Phase 2–4 puzzles)
  3. Progressive 3-hint system (each hint reduces max earned stars by 1)
  4. Result screen (1–3 stars, XP awarded, confetti, badge unlocks, "why this works" KaTeX explanation)
- Persistent **Zustand** store (`localStorage` key `signalquest-save-v1`) tracking XP, player level, stars, unlocks, daily streak, hearts, badges, settings, and a leaderboard-ready local structure
- Synthesized **Howler.js** sound effects (offline base64 WAV, mutable)
- Pure TypeScript **DSP library** in `/src/lib/dsp` (waveforms, energy/power, even/odd decomposition, affine time transforms, convolution, DFT/FFT, Z/s pole-zero evaluation)
- Live **Signal Sandbox** (waveform generator + real-time FFT spectrum)

## Setup & Run

```bash
npm install
npm run dev      # starts dev server on http://localhost:3000
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # production build to /dist
```

## Folder Layout

```text
src/
  components/
    AppShell.tsx          # Layout wrapper (TopBar + HUD + responsive mobile nav)
    GameHudBar.tsx        # XP bar, hearts, streak, stars, current world, mute toggle
    LevelEngine.tsx       # Mini-lesson -> Challenge -> Hints -> Result engine
    MathFormula.tsx       # KaTeX formula renderer
    OscilloscopeCanvas.tsx# HiDPI HTML5 Canvas real-time plotter
    TopBar.tsx            # 3-zone navigation header
    puzzles/              # Reusable puzzle components
  data/
    worlds.json           # 6 worlds metadata
    badges.json           # Badge definitions
    levels/world1.json..world6.json
    index.ts              # Typed loader & lookup helpers
  game/
    store.ts              # Zustand store persisted in localStorage
    types.ts              # Shared TypeScript interfaces
  lib/
    dsp/                  # signals.ts, convolution.ts, fft.ts, poleZero.ts
    sound.ts              # Howler.js synthesized sound bank
    confetti.ts           # Reduced-motion-aware confetti helper
  pages/
    HomePage.tsx
    WorldMapPage.tsx
    LevelPage.tsx
    SandboxPage.tsx
    BadgesPage.tsx
    SettingsPage.tsx
```

## Adding New Levels

Add a JSON object to the matching file in `src/data/levels/world*.json` and register its `id` in `src/data/worlds.json`. Every level follows the `LevelDefinition` schema in `src/game/types.ts`.

## Phased Roadmap

- **Phase 1 (Done):** Setup, routing, world map, level engine, HUD, XP/stars store, DSP core, World 1 playable loop
- **Phase 2:** World 1 & World 2 interactive puzzles (`Shift & Scale` drag puzzle, expanded waveform matching)
- **Phase 3:** World 3 & World 4 (`Classify the System` probe bench, animated `Convolution Builder`)
- **Phase 4:** World 5 & World 6 (`Harmonic Builder`, `Aliasing Rescue`, `Pole-Zero Placer`, `Filter Designer`)
- **Phase 5:** World-unlocked sandboxes, richer badges, audio polish, final QA, Vercel deployment
