// main.js — boot: canvas, loop, screenshot staging.
// Fixed 1280x720 world; the page scales it with CSS. No network requests.

import { VIEW } from './config.js';
import { Input } from './input.js';
import { AudioBank } from './audio.js';
import { World, stageForScreenshot } from './world.js';
import { drawWorld } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const audio = new AudioBank();
const world = new World(input, audio);
input.onFirstGesture = () => audio.unlock();

stageForScreenshot(world, new URLSearchParams(window.location.search));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  world.update(dt);
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawWorld(ctx, world);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
