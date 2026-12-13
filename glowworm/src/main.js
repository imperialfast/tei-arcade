// Entry point: boots the world, wires keyboard and mouse, runs the frame
// loop. In shot mode (?shot=start|play|end|preview&seed=N) it renders exactly
// one deterministic frame, sets the document title to done, and stops.

import { FIELD } from './config.js';
import { newWorld, startLevel, revealAround, tick, autoWalk, advanceScreen, clearPath } from './world.js';
import { boardGeom, render } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';
import wallet from '../../hub/wallet.js'; // hub: shared coin wallet + unlocks
import { beatsBots } from '../../hub/leaderboard.js'; // hub: world top board

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(location.search);
const SHOT_SCENE = params.get('shot');
const SHOT_SEED = Number(params.get('seed') || 1);

if (SHOT_SCENE) {
  const w = stageShot(SHOT_SCENE, SHOT_SEED);
  render(ctx, w, 1337.7); // fixed clock: pulses land at the same phase every time
  document.title = 'glowworm-shot-done';
} else {
  boot();
}

function boot() {
  const world = newWorld((Date.now() % 99991) | 0);
  { // hub unlock: Aurora skin (rainbow trail + head)
    try { world.aurora = wallet.load().unlocks.indexOf('glow-aurora') >= 0; } catch (e) { }
  }
  let last = performance.now();
  let prevPos = [world.player.x, world.player.y];
  let prevPickup = world.pickupTaken;
  let prevScreen = world.screen;

  const keymap = {
    ArrowUp: 'U', ArrowRight: 'R', ArrowDown: 'D', ArrowLeft: 'L',
    w: 'U', W: 'U', d: 'R', D: 'R', s: 'D', S: 'D', a: 'L', A: 'L',
  };

  addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      startLevel(world, world.level);
      revealAround(world);
      clearPath(world);
      return;
    }
    if (e.key === 'm' || e.key === 'M') { sfx.toggle(); return; }
    if (world.screen === 'title') { startLevel(world, 0); return; }
    if (world.screen === 'done' || world.screen === 'clear') {
      if (e.key === ' ' || e.key === 'Enter') advanceScreen(world);
      return;
    }
    const k = keymap[e.key];
    if (k) { e.preventDefault(); tick(world, 0.016, k); }
  });

  canvas.addEventListener('click', (e) => {
    if (world.screen === 'title') { startLevel(world, 0); return; }
    if (world.screen === 'done' || world.screen === 'clear') { advanceScreen(world); return; }
    const c = cellFromEvent(world, e);
    if (c) autoWalk(world, c[0], c[1]);
  });

  function cellFromEvent(w, e) {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (FIELD.width / rect.width);
    const my = (e.clientY - rect.top) * (FIELD.height / rect.height);
    const g = boardGeom(w.size);
    const x = Math.floor((mx - g.bx) / g.cell);
    const y = Math.floor((my - g.by) / g.cell);
    if (x < 0 || y < 0 || x >= w.size || y >= w.size) return null;
    return [x, y];
  }

  function inferSfx() {
    const pos = [world.player.x, world.player.y];
    if (pos !== prevPos) sfx.move();
    if (world.pickupTaken && !prevPickup) sfx.pickup();
    if (world.screen !== prevScreen) sfx.finish();
    prevPos = pos;
    prevPickup = world.pickupTaken;
    prevScreen = world.screen;
  }

  let hubReported = false; // hub: coin a full clear exactly once
  let hubBeats = 0; // hub: how many tei-bots this clear beats
  function hubCoin(w) {
    if (hubReported || w.screen !== 'clear') return;
    hubReported = true;
    const sc = Math.max(1, 2000 - w.totalSteps);
    try { wallet.onRunEnd('glow', { won: true, score: sc }); } catch (e) { }
    beatsBots('glow', sc).then((n) => { hubBeats = n; w.hubBeats = n; });
  }
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    tick(world, dt, null);
    inferSfx();
    render(ctx, world, t);
    hubCoin(world); // hub: coins on ALL CLEAR
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
