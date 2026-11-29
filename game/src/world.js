// Lullock's rules and state, with no drawing and no browser in it: four concentric
// rings of stars, each with a home angle to find. Turn a ring slowly until its
// constellation lines up; rest it there a moment and it settles, the night dims
// a notch and the hum quiets a notch. When all four rings have settled, the
// session closes on slow breathing, then a gentle goodnight. There is no score,
// no timer and no fail state anywhere in here — step() only ever moves forward.
import { ALIGN_TOLERANCE_DEG, BREATH, DIM_STEPS, FIELD, RINGS, SETTLE_SECONDS } from './config.js';

export const EVENT_ALIGN = 1;
export const EVENT_DONE = 2;

function angleDiff(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createWorld(random) {
  // A quiet field of faraway stars behind the rings, fixed for the session.
  const skyStars = [];
  for (let index = 0; index < 90; index += 1) {
    skyStars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: 0.6 + random() * 1.4,
      phase: random() * Math.PI * 2,
    });
  }

  const rings = RINGS.map((spec, index) => {
    const stars = [];
    const gap = 360 / spec.stars;
    for (let s = 0; s < spec.stars; s += 1) {
      // Each star sits near its slot, never exactly on it, so every sky is its own.
      stars.push({ offset: s * gap + (random() - 0.5) * gap * 0.5, big: random() < 0.25 });
    }
    return {
      index,
      radius: spec.radius,
      speed: spec.speed,
      stars,
      // Home is a generous turn away from where the ring starts, never a nudge.
      target: 50 + random() * 240,
      angle: random() * 360,
      settled: false,
      settleTimer: 0,
    };
  });

  const state = {
    rings,
    skyStars,
    settledCount: 0,
    dim: 0,
    phase: 'play',
    breathTime: 0,
    selected: 0,
    elapsed: 0,
  };

  function reset() {
    for (const ring of rings) {
      ring.settled = false;
      ring.settleTimer = 0;
    }
    state.settledCount = 0;
    state.dim = 0;
    state.phase = 'play';
    state.breathTime = 0;
    state.selected = 0;
    state.elapsed = 0;
  }

  /** Which breath we are on (0-based), and whether it is an in-breath or an out-breath. */
  function breathState() {
    const cycle = BREATH.inSeconds + BREATH.outSeconds;
    const total = BREATH.breaths * cycle;
    const t = Math.min(state.breathTime, total);
    const breath = Math.min(Math.floor(t / cycle), BREATH.breaths - 1);
    const within = t - breath * cycle;
    const phase = within < BREATH.inSeconds ? 'in' : 'out';
    const progress = phase === 'in' ? within / BREATH.inSeconds : (within - BREATH.inSeconds) / BREATH.outSeconds;
    return { breath, phase, progress, done: state.breathTime >= total };
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 and turns only the selected ring,
   * at that ring's own gentle speed. Returns EVENT_ALIGN when a ring settles and
   * EVENT_DONE when the last ring settles and the breathing cue begins.
   */
  function step(dt, direction) {
    state.elapsed += dt;
    let events = 0;

    if (state.phase === 'play') {
      const ring = rings[state.selected];
      if (direction !== 0 && !ring.settled) {
        ring.angle = (ring.angle + direction * ring.speed * dt + 360) % 360;
      }
      for (const each of rings) {
        if (each.settled) continue;
        const off = Math.abs(angleDiff(each.angle, each.target));
        if (off <= ALIGN_TOLERANCE_DEG) {
          each.settleTimer += dt;
          if (each.settleTimer >= SETTLE_SECONDS) {
            each.settled = true;
            each.angle = each.target;
            state.settledCount += 1;
            events |= EVENT_ALIGN;
            if (state.settledCount === rings.length) {
              state.phase = 'breath';
              events |= EVENT_DONE;
            }
          }
        } else {
          each.settleTimer = Math.max(0, each.settleTimer - dt * 2);
        }
      }
      // The dim eases toward its step, never jumps: a slow fade, not a switch.
      const target = DIM_STEPS[state.settledCount];
      state.dim = lerp(state.dim, target, Math.min(1, dt * 0.45));
      if (Math.abs(state.dim - target) < 0.001) state.dim = target;
    } else if (state.phase === 'breath') {
      state.breathTime += dt;
      const target = DIM_STEPS[rings.length];
      state.dim = lerp(state.dim, target, Math.min(1, dt * 0.3));
      if (breathState().done) state.phase = 'goodnight';
    }
    return events;
  }

  /** Turn the selected ring by hand, in degrees; a settled ring does not move. */
  function rotateSelected(deltaDeg) {
    const ring = rings[state.selected];
    if (state.phase !== 'play' || ring.settled) return;
    ring.angle = (ring.angle + deltaDeg + 360) % 360;
  }

  /** How far, in degrees, the selected ring still has to turn to reach home. */
  function selectedOffset() {
    const ring = rings[state.selected];
    return angleDiff(ring.target, ring.angle);
  }

  reset();
  return { state, reset, step, rotateSelected, breathState, selectedOffset, angleDiff };
}
