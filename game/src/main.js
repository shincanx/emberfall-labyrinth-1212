// Emberfall Labyrinth boot: build the game, bind input, run the frame loop.
// Screenshot states: ?shot=play|start|key|win&seed=1 places the real game mid-run.

import { EmberfallGame } from "./game.js";
import { drawGame } from "./render.js";
import { bindInput } from "./input.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const seed = params.get("seed") || "12";

const game = new EmberfallGame(seed);
const shot = params.get("shot");
if (shot) game.applyShotState(shot);
bindInput(canvas, game);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // In a screenshot state the clock is frozen so the capture is the posed run.
  if (!shot) game.update(dt);
  else game.updateParticles(0);
  drawGame(ctx, game, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for curious players in the console; the game needs nothing from it.
window.emberfall = game;
