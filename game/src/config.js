// Lullock tuning: every number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Everything here is slow on purpose: a tired adult
// should never feel rushed by a number in this file.

export const FIELD = { width: 1280, height: 720, centreX: 640, centreY: 372 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Four concentric rings, innermost first. Each ring carries its own stars. */
export const RINGS = [
  { radius: 92, stars: 5, speed: 26 },
  { radius: 152, stars: 7, speed: 22 },
  { radius: 214, stars: 9, speed: 18 },
  { radius: 276, stars: 11, speed: 15 },
];

/** How close, in degrees, a ring must sit to its home angle to settle and lock. */
export const ALIGN_TOLERANCE_DEG = 6;

/** Seconds a ring needs to rest inside tolerance before it settles. */
export const SETTLE_SECONDS = 0.9;

/** One slow breath: seconds breathing in, seconds breathing out. */
export const BREATH = { inSeconds: 4, outSeconds: 6, breaths: 3 };

/** The dimming ladder: brightness and hum volume at each settled ring, 0 to 4. */
export const DIM_STEPS = [0, 0.28, 0.52, 0.72, 0.9];
export const VOLUME_STEPS = [0.5, 0.38, 0.27, 0.16, 0.07];

/** Palette: deep indigo at the start, near-black by the last ring. Low contrast throughout. */
export const PALETTE = {
  skyTopStart: '#2e3a68',
  skyBottomStart: '#1a2140',
  skyTopEnd: '#070812',
  skyBottomEnd: '#030409',
  ring: '#8b96c4',
  ringSelected: '#cfd6f2',
  ringSettled: '#a8b6a0',
  star: '#e8e4c8',
  starDim: '#9a94b8',
  moon: '#efe9cf',
  moonGlow: '#b8b49a',
  text: '#d8d5e6',
  muted: '#8f8aa8',
  faint: '#6a6584',
  breathCircle: '#aab3d8',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
