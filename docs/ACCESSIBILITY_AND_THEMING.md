# Theming & Accessibility Reference

Reference for TypeRace's visual themes, typography, responsive breakpoints, motion controls, and keyboard accessibility.

---

## 1. Visual Themes (`frontend/src/styles.css` & `frontend/src/arena.css`)

Themes are applied via `document.documentElement.dataset.theme` and persisted per user (for registered accounts) and in `localStorage`.

| Theme ID | Mode | Primary Accent | Surface / Background Intent |
| --- | --- | --- | --- |
| `carbon` | Dark | `#facc15` (Racing Yellow) | Motorsport carbon dark (`#0f1115` / `#1a1d24`) |
| `paper` | Light | `#b45309` (Warm Amber) | High-contrast paper light (`#f5f5f0` / `#ffffff`) |
| `midnight` | Dark | `#a78bfa` (Electric Violet) | Deep midnight navy (`#0b0f1e` / `#141b33`) |

### Typography Stack

- **Display**: `'Barlow Condensed'`, `'Inter'`, sans-serif (used in motorsport headings, HUD numbers, podium tags).
- **UI Sans**: `'Inter'`, system sans-serif.
- **Monospace**: `'JetBrains Mono'`, `'Cascadia Code'`, `Consolas`, monospace (used for typing passages, `numeric` tabular metrics, room codes, badges).

---

## 2. Motion & Graphics Preferences

| Setting | Storage | Effect |
| --- | --- | --- |
| `graphicsQuality` | Local | `'high'` (1–1.75 DPR 3D), `'medium'` (1–1.25 DPR 3D), `'low'` (disables WebGL 3D and renders 2.5D CSS/SVG `RaceTrackFallback` & `GarageFallback`) |
| `reducedMotion` | Local | Sets `data-motion="reduced"`, disables 3D turntable rotation/parallax, bypasses car easing curves, disables victory confetti, and switches race cinematics to still WebP frames |
| `animateCinematics` | Local | Allows animated race cinematics unless `reducedMotion` is explicitly enabled |
| `fontSize` | Account + Local | Adjusts `.typing-view` passage font size between `18px` and `32px` |
| `sound` | Account + Local | Enables Web Audio API synthesized key clicks, error tones, countdown beeps, and finish chimes |

### Reduced Motion Detection

- `MotionConfig reducedMotion="user"` wraps the root app in `frontend/src/main.jsx`.
- `prefersReducedMotion()` (`frontend/src/utils/webgl.js`) and `prefersStillCinematics()` (`frontend/src/utils/alpineChapters.js`) respect both the in-app toggle and OS `(prefers-reduced-motion: reduce)`.
- CSS `@media (prefers-reduced-motion: reduce)` collapses transitions and animations across `.styles.css`, `.circuit.css`, and `.game.css`.

---

## 3. Keyboard & Screen-Reader Support

- **Focus Management**:
  - `:focus-visible` outlines (`2px solid var(--accent)`) are preserved across interactive controls.
  - Entering an active race automatically focuses `.typing-input`; if blurred, a clickable `.focus-prompt` overlay (`Click here to engage typing`) restores focus.
- **Modals**:
  - `Dialog` sets `role="dialog"`, `aria-modal="true"`, `aria-label`, locks background scroll, and closes on `Escape` or backdrop click.
- **Live Regions & Semantics**:
  - Toasts and loading indicators use `role="status"`; form/network errors use `role="alert"`.
  - Starting lights expose `role="status"` and `aria-live="polite"`.
  - Recharts visualizations include descriptive `role="img"` and `aria-label` containers.
  - Line breaks inside typing passages render visible `↵` glyphs while preserving actual `\n` matching.

---

## 4. Responsive Breakpoints

Tested across desktop (`1440px`), tablet/laptop (`1020px` / `960px` / `820px`), and mobile (`390px` / `360px`):

- **<= 1020px**: Split garage/setup layouts collapse to single column; mode tiles and grid slots move to 2 columns; HUD adapts to 3 columns.
- **<= 820px**: Header collapses primary links into a toggleable mobile menu; user pill compacts to avatar initial; keyboard heatmap keys resize cleanly without horizontal overflow.
- **<= 520px / 360px**: Mode tiles and grid slots stack into 1 column; race HUD moves to 2 columns; tables scroll horizontally inside `.table-wrap` so `document.documentElement.scrollWidth <= window.innerWidth`.
