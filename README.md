# Kathmandu Dash — The Endless Runner

![Kathmandu Dash Hero Banner](./public/hero-banner.png)

**Kathmandu Dash** is a fast-paced, mobile-friendly 2D endless runner web game and gaming portal set in golden-hour Kathmandu, Nepal. Sprint past snow-capped Himalayan peaks, Swayambhunath Stupa, and red-brick Newari courtyards while leaping over wicker *dokos* and cycle rickshaws, ducking under dangling Kathmandu utility wires, and collecting Nepali power-ups.

Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, a **custom 60-FPS HTML5 2D Canvas engine**, and a **pure Web Audio API synthesizer** (zero external audio files required).

---

## Features

- **Custom 60-FPS HTML5 2D Canvas Engine:** Crisp Device Pixel Ratio (Retina/HiDPI) scaling, delta-time physics, and smooth `requestAnimationFrame` rendering with zero third-party game engine overhead.
- **Illustrated Golden-Hour Kathmandu World:**
  - Multi-stop sunset sky gradient (`#1E1B4B` -> `#7C2D12` -> `#EA580C` -> `#FBBF24`) with glowing sun, drifting clouds, and floating sunset dust motes.
  - Real-time sine-wave fluttering Tibetan prayer flags (*Lungta*) waving across the upper sky.
  - **4-Layer Parallax Scrolling:**
    1. **Himalayan Peaks (10% speed):** Snow-capped ridges with sunlit orange highlights and cool alpine shadows.
    2. **Swayambhunath Stupa (22% speed):** Iconic white dome, golden harmika with painted Buddha eyes, stepped spire, and flanking chaityas.
    3. **Newari Architecture (45% speed):** Red-brick houses, curved pagoda roofs, glowing carved *Aankhijhyal* lattice windows, hanging wires, and warm lanterns.
    4. **Kathmandu Street (100% speed):** Textured cobblestone/asphalt road with painted curbs and footstep dust particles.
- **Expressive Character & Fluid Controls:** Articulated Dhaka Topi runner with sinusoidal stride, jump tuck, mid-air double-jump 360° somersault, low slide (50% hitbox reduction), mid-air fast-fall into slide, and ground drop-shadows on every entity.
- **Synthesized Web Audio SFX:** Pure Web Audio API sound effects for jump, double-jump whoosh, slide swoosh, pitch-escalating Mohar coin chimes, festive pentatonic power-up jingle, shield shatter, and crash thud—with persistent mute state.
- **Gaming Portal UI:** Sticky glassmorphic navbar, interactive Game Arena, **How to Play & Nepali Power-Ups** field guide, **Top 5 Personal Leaderboard** persisted in `localStorage`, and a **Kathmandu Heritage** cultural showcase.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router) |
| **Language** | TypeScript (`strict: true`) |
| **UI & Styling** | React 19, Tailwind CSS v4 |
| **Game Rendering** | Custom 60-FPS HTML5 2D Canvas API |
| **Audio** | Native Web Audio API (`src/lib/soundEngine.ts`) |
| **Persistence** | Browser `localStorage` (Best Score, Top 5 Runs, Mute state) |

---

## Getting Started

### Prerequisites

- **Node.js** `18.18+` (or `20+` recommended)
- **npm** `9+`

### 1. Clone the Repository

```bash
git clone https://github.com/Prayush-Shrestha/Kathmandu-Dash.git
cd Kathmandu-Dash
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to play.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Next.js development server with Hot Module Replacement. |
| `npm run build` | Creates an optimized production build. |
| `npm run start` | Serves the production build locally. |
| `npm run typecheck` | Runs strict TypeScript type-checking (`tsc --noEmit`). |
| `npm run lint` | Runs Next.js ESLint checks. |

---

## Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| **Jump** | `Space`, `ArrowUp`, or `W` | Tap anywhere on the canvas |
| **Double Jump (Somersault)** | Press Jump again while mid-air | Tap again while mid-air |
| **Slide / Duck** | `ArrowDown` or `S` (hold or tap for 600ms) | Swipe Down |
| **Fast-Fall into Slide** | Press `ArrowDown` / `S` while mid-air | Swipe Down while mid-air |
| **Pause / Resume** | `P` or `Esc` (or Pause button) | Tap Pause button |
| **Instant Replay (Game Over)** | `Space` or click **PLAY AGAIN** | Tap **PLAY AGAIN** |

---

## Gameplay Mechanics

### Difficulty Progression
- Scroll speed starts at **`360 px/s`** and smoothly scales up to **`780 px/s`** based on distance traveled.
- Obstacle spawn intervals tighten gradually while always guaranteeing fair horizontal landing gaps.

### Obstacles
- **Ground Hazards (Jump over):**
  - Woven bamboo **Doko** baskets with *namlo* straps
  - Decorated Kathmandu **Cycle Rickshaws** with spinning spoked wheels
  - Reflective orange-and-white **Road Barricades**
- **Aerial Hazards (Slide under or time a low jump):**
  - Low-hanging tangled **Kathmandu Utility Wires**
  - Swooping **Temple Pigeons**

### Collectibles & Nepali Power-Ups

| Item | Effect | Duration |
| :--- | :--- | :--- |
| **Mohar Coins** | Spawn in arcs over obstacles and lines under wires; `+10` points each with pitch-escalating combo chimes. | Instant |
| **Steaming Momo Plate** | Doubles all distance and coin score gains (`2x`) with a golden aura. | `8 seconds` |
| **Masala Chiya** | Grants a protective shield that absorbs one obstacle collision with a shatter burst. | Until hit |
| **Khukuri Magnet** | Automatically pulls all Mohar coins within a `280px` radius toward the runner. | `8 seconds` |

---

## Project Structure

```text
Kathmandu-Dash/
├── public/
│   ├── hero-banner.png          # Key art backdrop displayed on the Start Screen
│   └── logo.png                 # (Optional) Standalone emblem logo for Navbar & Start Screen
├── src/
│   ├── app/
│   │   ├── globals.css          # Tailwind v4 imports & custom floating/glow animations
│   │   ├── layout.tsx           # Root HTML layout, viewport config & page metadata
│   │   └── page.tsx             # Gaming portal (Navbar, Game Arena, Guides, Leaderboard, Lore)
│   ├── components/
│   │   └── KathmanduDashGame.tsx # Custom 60-FPS HTML5 Canvas game engine & HUD/Modal overlays
│   └── lib/
│       └── soundEngine.ts       # Pure Web Audio API sound effect synthesizer
├── .gitignore
├── next.config.ts
├── package.json
├── postcss.config.mjs
└── tsconfig.json
```

---

## Architecture Overview

1. **Portal Shell (`src/app/page.tsx`):**
   Manages top-level user state persisted in `localStorage` (`bestScore`, Top 5 `runs`, and `muted` preference) and passes callbacks (`onRunComplete`, `onToggleMute`) into the game arena so the Navbar and Leaderboard stay in sync automatically.
2. **Game Engine (`src/components/KathmanduDashGame.tsx`):**
   Keeps all 60-FPS mutable physics, parallax offsets, entity arrays, and particles inside a single `useRef` so the simulation runs smoothly without triggering React re-renders on every frame. HUD stats are synced to React state on a throttled ~20 Hz interval or immediately on key events (power-up pickup, shield break, game over).
3. **Synthesized Audio (`src/lib/soundEngine.ts`):**
   Lazily initializes and unlocks a single browser `AudioContext` on first user gesture and synthesizes every sound effect procedurally using oscillators, gain envelopes, and filtered noise buffers.

---

## Customizing Artwork

- Replace `public/hero-banner.png` to customize the Start Screen key art.
- Add `public/logo.png` to display a standalone emblem logo in the Navbar and Start Screen (if omitted, a clean styled text emblem is rendered automatically).

---

## Deployment

The easiest way to deploy **Kathmandu Dash** is with [Vercel](https://vercel.com):

1. Push your repository to GitHub (`git push -u origin main`).
2. Import the repository in Vercel—Next.js is detected automatically.
3. Click **Deploy**.

---

## License

This project is open source and available for personal and educational use.
