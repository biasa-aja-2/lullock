// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. The sky is a slow gradient from deep indigo to
// near-black as the dim grows; the rings are thin circles of stars around a soft
// moon; a settled ring glows faintly green and its constellation line joins up.
// Nothing flashes, nothing jumps: every change here eases.
import { FIELD, FONT, FONT_UI, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';
export const SCREEN_GOODNIGHT = 'goodnight';

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mix(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)},${Math.round(ca[1] + (cb[1] - ca[1]) * t)},${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

function starPoint(context, x, y, r) {
  context.beginPath();
  context.moveTo(x, y - r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.quadraticCurveTo(x, y, x, y + r);
  context.quadraticCurveTo(x, y, x - r, y);
  context.quadraticCurveTo(x, y, x, y - r);
  context.fill();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, font) {
    const key = size + (font || FONT_UI);
    if (!fonts.has(key)) fonts.set(key, `${size}px ${font || FONT_UI}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky(state) {
    const dim = state.dim;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, mix(PALETTE.skyTopStart, PALETTE.skyTopEnd, dim));
    gradient.addColorStop(1, mix(PALETTE.skyBottomStart, PALETTE.skyBottomEnd, dim));
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Faraway stars, twinkling almost too slowly to notice.
    const alpha = 0.75 - dim * 0.45;
    for (const star of state.skyStars) {
      const twinkle = 0.7 + 0.3 * Math.sin(state.elapsed * 0.4 + star.phase);
      context.globalAlpha = alpha * twinkle;
      context.fillStyle = PALETTE.starDim;
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawMoon(state) {
    const dim = state.dim;
    const x = FIELD.centreX;
    const y = FIELD.centreY;
    const glow = context.createRadialGradient(x, y, 4, x, y, 90);
    glow.addColorStop(0, mix(PALETTE.moonGlow, '#2a2a33', dim));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalAlpha = 0.5 - dim * 0.3;
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, 90, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 0.95 - dim * 0.35;
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(x, y, 34, 0, Math.PI * 2);
    context.fill();
    // The moon's quiet craters, in a shade darker than itself.
    context.globalAlpha = 0.16;
    context.fillStyle = '#8a8468';
    context.beginPath();
    context.arc(x - 10, y - 6, 7, 0, Math.PI * 2);
    context.arc(x + 9, y + 10, 5, 0, Math.PI * 2);
    context.arc(x + 12, y - 12, 4, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function ringPoint(ring, offsetDeg) {
    const a = (ring.angle + offsetDeg) * Math.PI / 180;
    return { x: FIELD.centreX + Math.cos(a) * ring.radius, y: FIELD.centreY + Math.sin(a) * ring.radius };
  }

  function drawRings(state, selected) {
    for (const ring of state.rings) {
      const isSelected = ring.index === selected && state.phase === 'play';
      context.lineWidth = isSelected ? 2.5 : 1.2;
      context.strokeStyle = ring.settled
        ? PALETTE.ringSettled
        : isSelected ? PALETTE.ringSelected : PALETTE.ring;
      context.globalAlpha = ring.settled ? 0.85 : isSelected ? 0.9 : 0.5 - state.dim * 0.15;
      context.beginPath();
      context.arc(FIELD.centreX, FIELD.centreY, ring.radius, 0, Math.PI * 2);
      context.stroke();
      // A small marker shows where home is: a faint crescent on the ring's edge.
      const home = ringPoint({ angle: 0, radius: ring.radius }, ring.target);
      context.globalAlpha = 0.55 - state.dim * 0.2;
      context.fillStyle = PALETTE.moon;
      context.beginPath();
      context.arc(home.x, home.y, 4, 0, Math.PI * 2);
      context.fill();
      // The constellation line joins the stars once the ring has settled.
      if (ring.settled) {
        context.globalAlpha = 0.55;
        context.strokeStyle = PALETTE.ringSettled;
        context.lineWidth = 1.5;
        context.beginPath();
        for (let s = 0; s < ring.stars.length; s += 1) {
          const p = ringPoint(ring, ring.stars[s].offset);
          if (s === 0) context.moveTo(p.x, p.y);
          else context.lineTo(p.x, p.y);
        }
        context.closePath();
        context.stroke();
      }
      for (const star of ring.stars) {
        const p = ringPoint(ring, star.offset);
        context.globalAlpha = ring.settled ? 0.95 : 0.8 - state.dim * 0.25;
        context.fillStyle = PALETTE.star;
        if (star.big) starPoint(context, p.x, p.y, 9);
        else {
          context.beginPath();
          context.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
    }
  }

  function drawHud(state, selected) {
    const settled = state.settledCount;
    text('Lullock', 36, 52, 26, PALETTE.text, 'left', FONT);
    const line = settled === 0
      ? 'turn the rings slowly — line each constellation up with its crescent'
      : settled < 4
        ? `the night dims… ${settled} of 4 constellations resting`
        : 'the night is dim now — breathe';
    text(line, 36, 84, 17, PALETTE.muted, 'left');
    // Four small dots, one per ring: filled as each constellation settles.
    for (let i = 0; i < 4; i += 1) {
      const x = FIELD.width - 36 - (3 - i) * 26;
      context.globalAlpha = i < settled ? 0.95 : 0.4;
      context.fillStyle = i < settled ? PALETTE.ringSettled : PALETTE.muted;
      context.beginPath();
      context.arc(x, 44, i === selected ? 8 : 6, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    text('← → turn · 1–4 or Tab choose a ring · drag a ring to turn it', FIELD.width / 2, FIELD.height - 26, 16, PALETTE.faint, 'center');
  }

  function drawPanel(title, lines, prompt, titleSize) {
    const width = 640;
    const height = 150 + lines.length * 34 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.globalAlpha = 0.55;
    context.fillStyle = '#0a0c1c';
    context.fillRect(x, y, width, height);
    context.globalAlpha = 1;
    context.strokeStyle = PALETTE.ring;
    context.globalAlpha = 0.35;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, height);
    context.globalAlpha = 1;
    text(title, FIELD.width / 2, y + 86, titleSize || 52, PALETTE.text, 'center', FONT);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 140 + index * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 20, PALETTE.star, 'center');
  }

  const TITLE_LINES = [
    'One slow puzzle. Four rings of stars, one quiet night.',
    'Turn each ring until its stars meet their crescent,',
    'then rest — the sky dims a little, the hum quiets a little.',
    'When all four rest, breathe with the moon, and sleep.',
  ];

  function drawBreath(state, breath) {
    const dim = state.dim;
    const radius = breath.phase === 'in'
      ? 60 + breath.progress * 70
      : 130 - breath.progress * 70;
    const glow = context.createRadialGradient(FIELD.centreX, FIELD.centreY, 10, FIELD.centreX, FIELD.centreY, radius + 60);
    glow.addColorStop(0, mix(PALETTE.breathCircle, '#1a1a26', dim));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalAlpha = 0.35;
    context.fillStyle = glow;
    context.beginPath();
    context.arc(FIELD.centreX, FIELD.centreY, radius + 60, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 0.8;
    context.strokeStyle = PALETTE.breathCircle;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(FIELD.centreX, FIELD.centreY, radius, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
    const word = breath.phase === 'in' ? 'breathe in…' : 'breathe out…';
    text(word, FIELD.centreX, FIELD.centreY + 8, 34, PALETTE.text, 'center', FONT);
    text(`breath ${breath.breath + 1} of 3 — slow, all the way down`, FIELD.centreX, FIELD.centreY + 190, 18, PALETTE.muted, 'center');
  }

  /** Paint one frame: the sky, the moon, the rings, then the screen's own layer. */
  function draw(state, screen, breath) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.skyBottomStart;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawMoon(state);
    if (screen === SCREEN_TITLE) {
      drawRings(state, -1);
      drawPanel('Lullock', TITLE_LINES, 'press Space or click to begin the night', 56);
      return;
    }
    if (screen === SCREEN_BREATH) {
      drawRings(state, -1);
      drawBreath(state, breath);
      return;
    }
    if (screen === SCREEN_GOODNIGHT) {
      drawRings(state, -1);
      text('goodnight', FIELD.centreX, FIELD.centreY - 10, 54, PALETTE.text, 'center', FONT);
      text('the stars are resting now — so are you', FIELD.centreX, FIELD.centreY + 44, 20, PALETTE.muted, 'center');
      text('press Space to begin another quiet night', FIELD.centreX, FIELD.centreY + 130, 18, PALETTE.star, 'center');
      return;
    }
    drawRings(state, state.selected);
    drawHud(state, state.selected);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
