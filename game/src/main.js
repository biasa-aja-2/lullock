// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, the
// breathing cue, and goodnight. Nothing here keeps a score or a timer.
//
// ?seed=N fixes the night's sky. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ALIGN, EVENT_DONE } from './world.js';
import { ACTION_BEGIN, ACTION_PICK, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_BREATH, SCREEN_GOODNIGHT, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
// A small read-only handle for automated playtests; the game never reads it.
window.__lullock = { world };
const renderer = createRenderer(canvas);
const audio = createAudio();

/** The ring whose circle a tap lands nearest, or -1 when the tap is nowhere near a ring. */
function ringAtTap(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const offsetX = (rect.width - FIELD.width * scale) / 2;
  const offsetY = (rect.height - FIELD.height * scale) / 2;
  const x = (event.clientX - rect.left - offsetX) / scale;
  const y = (event.clientY - rect.top - offsetY) / scale;
  const dist = Math.hypot(x - FIELD.centreX, y - FIELD.centreY);
  let best = -1;
  let bestGap = 42;
  for (const ring of world.state.rings) {
    const gap = Math.abs(dist - ring.radius);
    if (gap < bestGap) {
      bestGap = gap;
      best = ring.index;
    }
  }
  return best;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.breath || world.breathState());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(
    canvas,
    (deltaDeg) => {
      // Dragging turns the selected ring by hand, gently, a degree at a time.
      world.rotateSelected(deltaDeg);
    },
    (event) => {
      const ring = ringAtTap(event);
      if (ring >= 0) world.state.selected = ring;
    },
  );
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startNight() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.start();
    announce('Lullock. Turn the rings slowly until each constellation meets its crescent.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_PICK) {
      const picked = input.takePicked();
      if (picked === -2) {
        world.state.selected = (world.state.selected + 1) % world.state.rings.length;
      } else if (picked >= 0) {
        world.state.selected = picked;
      }
      return;
    }
    if (actions & ACTION_BEGIN) {
      if (screen === SCREEN_TITLE || screen === SCREEN_GOODNIGHT) startNight();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0);
      return;
    }
    const events = world.step(STEP, input.direction());
    if (events & EVENT_ALIGN) {
      audio.chime();
      audio.setLevel(world.state.settledCount);
      announce(world.state.settledCount < 4
        ? `A constellation rests. ${world.state.settledCount} of 4. The night dims a little.`
        : 'All four constellations rest. Breathe with the moon.');
    }
    if (events & EVENT_DONE) screen = SCREEN_BREATH;
    if (world.state.phase === 'goodnight') screen = SCREEN_GOODNIGHT;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_BREATH || screen === SCREEN_GOODNIGHT) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_BREATH)) {
        step();
        accumulator -= STEP;
      }
      if (screen === SCREEN_GOODNIGHT) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world.breathState());
  }

  announce('Lullock. Press Space or click to begin the night.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
