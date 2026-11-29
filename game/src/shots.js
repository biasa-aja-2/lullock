// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot that turns each ring
// toward its crescent and rests there until it settles, so the frame is what a
// real session looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_BREATH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const MAX_STEPS_PER_RING = 6000;
const END_BREATH_SECONDS = 2.5;

/** Turn ring `index` toward its crescent until it settles, the slow way. */
function settleRing(world, index) {
  world.state.selected = index;
  for (let step = 0; step < MAX_STEPS_PER_RING; step += 1) {
    const ring = world.state.rings[index];
    if (ring.settled) return;
    const off = world.selectedOffset();
    const direction = off > 0 ? 1 : -1;
    world.step(STEP, direction);
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0);
    return { screen: SCREEN_TITLE };
  }
  const count = name === 'end' ? 4 : 2;
  for (let index = 0; index < count; index += 1) settleRing(world, index);
  if (name === 'end') {
    // A couple of seconds into the first slow breath, the cue in full view.
    for (let index = 0; index < END_BREATH_SECONDS / STEP; index += 1) world.step(STEP, 0);
    return { screen: SCREEN_BREATH, breath: world.breathState() };
  }
  return { screen: SCREEN_PLAY };
}
