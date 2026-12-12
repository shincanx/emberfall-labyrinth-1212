// Keyboard and mouse input: WASD/arrows to walk, click a corridor to pathfind there,
// buttons for every overlay. The game state decides what an action means.

import { getButtons } from "./render.js";

const KEYMAP = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ShiftLeft: "sprint", ShiftRight: "sprint",
};

export function bindInput(canvas, game) {
  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const pressButton = (id) => {
    game.sound.unlock();
    if (id === "start" || id === "restart") game.startRun();
    else if (id === "help") { game.helpReturn = game.state; game.state = "help"; game.sound.click(); }
    else if (id === "back") { game.state = game.helpReturn; game.sound.click(); }
    else if (id === "resume") { game.state = "playing"; game.sound.click(); }
    else if (id === "next") game.nextLevel();
    else if (id === "pause") { if (game.state === "playing") game.state = "paused"; }
    else if (id === "mute") { game.sound.muted = !game.sound.muted; }
  };

  canvas.addEventListener("mousemove", (event) => {
    game.mouse = { ...toCanvas(event), down: game.mouse.down };
  });

  canvas.addEventListener("mousedown", (event) => {
    const pos = toCanvas(event);
    game.mouse = { ...pos, down: true };
    game.sound.unlock();
    for (const b of getButtons(game)) {
      if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
        pressButton(b.id);
        return;
      }
    }
    if (game.state === "playing") {
      const cell = game.pxToCell(pos.x, pos.y);
      game.setWaypoint(cell);
    }
  });

  window.addEventListener("mouseup", () => { game.mouse.down = false; });

  window.addEventListener("keydown", (event) => {
    const action = KEYMAP[event.code];
    if (action) {
      game.keys.add(action);
      if (event.code.startsWith("Arrow")) event.preventDefault();
      if (game.state === "title" && action !== "sprint") game.startRun();
      return;
    }
    if (event.code === "Enter" || event.code === "Space") {
      event.preventDefault();
      if (game.state === "title" || game.state === "gameover" || game.state === "victory") game.startRun();
      else if (game.state === "levelclear") game.nextLevel();
      else if (game.state === "paused") game.state = "playing";
      else if (game.state === "help") game.state = game.helpReturn;
    } else if (event.code === "KeyP" || event.code === "Escape") {
      if (game.state === "playing") game.state = "paused";
      else if (game.state === "paused") game.state = "playing";
      else if (game.state === "help") game.state = game.helpReturn;
    } else if (event.code === "KeyR") {
      if (game.state !== "title") game.startRun();
    } else if (event.code === "KeyM") {
      game.sound.muted = !game.sound.muted;
    } else if (event.code === "KeyH") {
      if (game.state === "help") game.state = game.helpReturn;
      else { game.helpReturn = game.state; game.state = "help"; }
    }
  });

  window.addEventListener("keyup", (event) => {
    const action = KEYMAP[event.code];
    if (action) game.keys.delete(action);
  });

  window.addEventListener("blur", () => game.keys.clear());
  return { pressButton };
}
