# Frontend & 3D Graphics Guide

Developer notes for the React 19 + Vite client, typing engine, motion smoothing, themes, and WebGL/2.5D rendering pipeline.

---

## 1. Routing & Code Splitting (`frontend/src/main.jsx`)

- `Home` (`/`) is eagerly loaded for fast initial paint.
- Secondary routes (`/race/:code`, `/room/new`, `/practice`, `/sessions`, `/leaderboard`, `/u/:username`, `/texts/submit`, `/admin`) are code-split with `React.lazy()` inside `<Suspense>`.
- The entire app is wrapped in:
  1. `ErrorBoundary` — catches unexpected render failures and offers a page reload button.
  2. `MotionConfig reducedMotion="user"` — respects OS-level reduced motion preferences across Framer Motion primitives.
  3. `BrowserRouter` + `AppProvider` + `Shell`.

---

## 2. Session, Settings, & Clock Sync (`frontend/src/lib.jsx`)

### Storage Split

- **Session (`sessionStorage['typerace-session']`)**: stores `{ token, user }` per browser tab so guest sessions or accounts stay isolated across tabs during local testing. Verified on mount via `GET /api/v1/auth/me`.
- **Preferences (`localStorage['typerace-settings']`)**:
  - Server-synced for registered users (`PATCH /api/v1/users/me/settings`): `theme` (`carbon` | `paper` | `midnight`), `fontSize` (`18`–`32`), `sound` (boolean).
  - Client-only preferences: `graphicsQuality` (`low` | `medium` | `high`), `reducedMotion` (boolean), `animateCinematics` (boolean), `carColor` (hex), `carModel` (`spectral` | `open-wheel`).

### Five-Sample Clock Synchronization (`useClock`)

- On socket connection and every 30 seconds thereafter, `useClock(socket)` sends five sequential `time:ping` events with `{ t0: Date.now() }`.
- Each sample estimates `offset = serverNow - (t0 + latency / 2)` and records `rtt`.
- The five samples are sorted by `offset`, and the **median** (`samples[2].offset`) is retained in a ref.
- `clock.now()` returns `Date.now() + offset.current`, allowing countdowns, endurance deadlines, and keystroke timestamps (`t = now() - run.startAt`) to remain accurate even if the client's wall clock is skewed.

---

## 3. Typing Engine & Local Car Motion

### Input Capture (`frontend/src/hooks/useTyping.js`)

- Uses a hidden `<textarea className="typing-input">` paired with memoized `<PassageGroup>` chunks of 64 characters (`frontend/src/components/TypingArea.jsx`) so long passages (including 5-minute Endurance runs) stay fast.
- **Error-Stop Rule**: If the last typed character does not match the expected passage character, `blocked` becomes `true`. Further character inputs increment `mistakes` and `total.current` (reducing local accuracy) without advancing `typed` until `Backspace` is pressed.
- **Batching & Retries**:
  - Keystrokes are pushed immediately to an in-memory queue (`{ k, t }`).
  - Every `200` ms, up to `60` keys are spliced and emitted via `race:keys` with a monotonic `seq`.
  - Timed-out batches retry up to 3 times (`300` ms delay).
  - Window `blur`, `focus`, and `visibilitychange` events emit `race:signal` for server-side trust context.
- **Paste & Drop Prevention**: `onPaste` and `onDrop` call `e.preventDefault()` and report `{ type: 'paste' }` when the race is active.

### Smooth Car Motion (`frontend/src/utils/carMotion.js`)

- Rather than snapping cars between 10 Hz (`100` ms) server progress ticks, the local player's car animates directly from accepted local keystrokes via `recordCarStep()` and `carPosition()`.
- Each step decays over `COAST_MS = 2500` ms using a blend of a `180` ms launch impulse (`0.28 * launch^2`) and a `2500` ms coast curve (`0.72 * coast^2`), producing natural acceleration on fast bursts and smooth deceleration when pausing.
- When `reducedMotion` is enabled, `carPosition()` easing is bypassed and cars reflect direct character positions without animation.

---

## 4. 3D Rendering & 2.5D Fallback

### Track Selection (`frontend/src/components/Track.jsx`)

- `use3D` is enabled only when `hasWebGLSupport()` returns `true` **and** `settings.graphicsQuality !== 'low'`.
- If WebGL context creation fails, an error occurs inside `TrackErrorBoundary`, or `Low (2.5D)` is selected, `RaceTrackFallback.jsx` renders an accessible CSS/SVG multi-lane asphalt circuit with the same server-authoritative standings and local motion easing.

### 3D Components (`frontend/src/components/three/`)

- **`GarageScene.jsx`**: Interactive showroom turntable with pointer parallax, grid floor texture, illuminated plinth, and car model switcher (`SpectralCar` vs `OpenWheelCar`). Includes `GarageFallback` SVG stage when WebGL is disabled or quality is `low`.
- **`RaceTrack3D.jsx`**:
  - Supports three visual configurations:
    1. **Alpine Pass** (default sprint): curved track (`raceCourse.js`), `AlpinePanorama` HDR skybox, and `AlpineRoadside` (sloped terrain, instanced pine forest, guardrails, bend signs).
    2. **Apex Circuit (City)** (`alpine = false`): straight stadium track with dusk shader sky, procedural lit building horizon, neon barriers, and floodlight towers.
    3. **River City Endurance** (`endurance = true`): extended curved route transitioning through highway forest, animated GLSL water shader + arched bridge, and downtown towers.
  - Supports **Chase** and **Trackside** (`wide`) camera modes, plus automatic sweeping camera orbits during `COUNTDOWN` and `FINISHED` (unless `reducedMotion` is active).
- **Resource Disposal**: Textures, geometries, and cloned materials created in `useMemo` are explicitly disposed on unmount in `useEffect` cleanup hooks to avoid GPU memory leaks across races.

---

## 5. Themes, Cinematics, & Accessibility

- **Themes** (`frontend/src/styles.css`):
  - `carbon` (default dark motorsport palette, `#080b10` / `#facc15` accent)
  - `paper` (high-contrast light theme, `#f5f5f0` / `#b45309` accent)
  - `midnight` (deep navy/violet palette, `#0b0f1e` / `#a78bfa` accent)
- **Cinematics (`CinematicReel.jsx`, `RaceCinematic.jsx`, `StartingLights.jsx`)**:
  - Uses animated WebP assets in `frontend/public/cinematics/` and switches to still `.webp` frames when `prefersStillCinematics(settings)` is true (`reducedMotion` setting or OS `prefers-reduced-motion: reduce`, unless overridden by `always animate race cinematics`).
- **Keyboard Shortcuts**:
  - `Escape`: closes open `Dialog` modals (`AuthModal`, `SettingsModal`, `Replay`, `TextEditor`).
  - `Tab` then `Enter` (within `1.5` seconds on finished Solo Practice results): immediately returns to `/practice` for the next run.
