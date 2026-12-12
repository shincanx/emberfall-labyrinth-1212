// Emberfall Labyrinth game state: levels, movement, sentries, pickups, scoring.
// Rendering lives in render.js; this file only decides what is true.

import { LEVELS, SCORE } from "./levels.js";
import { makeRng } from "./rng.js";
import { generateMaze, distanceField, findPath, scatterCells, cellKey, openNeighbours } from "./maze.js";
import { SoundEngine } from "./audio.js";

export const VIEW = { width: 1280, height: 800, mazeX: 28, mazeY: 96, mazeW: 884, mazeH: 640, panelX: 936 };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class EmberfallGame {
  constructor(seedText = "emberfall") {
    this.seedText = seedText;
    this.sound = new SoundEngine();
    this.state = "title";
    this.helpReturn = "title";
    this.levelIndex = 0;
    this.score = 0;
    this.totalSteps = 0;
    this.totalTime = 0;
    this.coinsTotal = 0;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.flash = 0;
    this.message = "";
    this.messageUntil = 0;
    this.setupLevel(0, true);
  }

  get level() { return LEVELS[this.levelIndex]; }
  get playerCell() { return { x: Math.floor(this.player.x), y: Math.floor(this.player.y) }; }
  get exploredFraction() { return this.explored.size / (this.maze.cols * this.maze.rows); }

  setupLevel(index, freshRun = false) {
    this.levelIndex = index;
    const cfg = this.level;
    const rng = makeRng(this.seedText + ":level:" + index);
    this.rng = rng;
    this.maze = generateMaze(cfg.cols, cfg.rows, rng, cfg.braid);
    this.cell = Math.min(VIEW.mazeW / cfg.cols, VIEW.mazeH / cfg.rows);
    this.originX = VIEW.mazeX + (VIEW.mazeW - this.cell * cfg.cols) / 2;
    this.originY = VIEW.mazeY + (VIEW.mazeH - this.cell * cfg.rows) / 2;
    this.start = { x: 0, y: cfg.rows - 1 };
    const fromStart = distanceField(this.maze, this.start.x, this.start.y);
    this.exit = this.farthestCell(fromStart);
    const fromExit = distanceField(this.maze, this.exit.x, this.exit.y);
    this.keyCell = this.pickKeyCell(fromStart, fromExit, rng);
    const taken = new Set([cellKey(this.start.x, this.start.y), cellKey(this.exit.x, this.exit.y), cellKey(this.keyCell.x, this.keyCell.y)]);
    this.coins = scatterCells(this.maze, rng, cfg.coins, this.start, 3, taken).map((c) => ({ ...c, taken: false, phase: rng.range(0, 6.28) }));
    this.oils = scatterCells(this.maze, rng, cfg.oil, this.start, 5, taken).map((c) => ({ ...c, taken: false, phase: rng.range(0, 6.28) }));
    this.traps = scatterCells(this.maze, rng, cfg.traps, this.start, 4, taken).map((c) => ({ ...c, armed: true, cooldown: 0, phase: rng.range(0, 6.28) }));
    this.sentries = [];
    const spawns = scatterCells(this.maze, rng, cfg.sentries, this.start, Math.floor(cfg.cols * 0.55), taken);
    for (const s of spawns) {
      this.sentries.push({
        x: s.x + 0.5, y: s.y + 0.5, home: { ...s }, path: [], repath: rng.range(0, 0.4),
        mode: "patrol", phase: rng.range(0, 6.28), stun: 0,
      });
    }
    this.wallRects = this.buildWallRects();
    this.player = {
      x: this.start.x + 0.5, y: this.start.y + 0.5, vx: 0, vy: 0,
      facing: -Math.PI / 2, moving: false, sprinting: false, invulnerable: 0, stepPhase: 0,
    };
    this.hasKey = false;
    this.keyTaken = false;
    this.hearts = freshRun ? 3 : clamp(this.hearts + 1, 1, 5);
    this.lantern = cfg.lanternSeconds;
    this.levelTime = 0;
    this.levelSteps = 0;
    this.levelCoins = 0;
    this.stamina = 1;
    this.waypoint = null;
    this.walkPath = [];
    this.explored = new Set();
    this.lastCell = { ...this.start };
    this.revealAround(this.start.x, this.start.y, 4);
    this.say(cfg.hint, 5);
  }

  farthestCell(dist) {
    let best = { x: 0, y: 0 }, bestD = -1;
    for (let x = 0; x < this.maze.cols; x++)
      for (let y = 0; y < this.maze.rows; y++)
        if (dist[x][y] > bestD) { bestD = dist[x][y]; best = { x, y }; }
    return best;
  }

  pickKeyCell(fromStart, fromExit, rng) {
    const candidates = [];
    for (let x = 0; x < this.maze.cols; x++)
      for (let y = 0; y < this.maze.rows; y++) {
        const score = Math.min(fromStart[x][y], fromExit[x][y]);
        if (fromStart[x][y] >= 6) candidates.push({ x, y, score: score + rng.range(0, 3) });
      }
    candidates.sort((a, b) => b.score - a.score);
    const top = candidates.slice(0, Math.max(3, candidates.length >> 4));
    const c = rng.pick(top);
    return { x: c.x, y: c.y };
  }

  buildWallRects() {
    const rects = [], t = 0.17, half = t / 2;
    const { cols, rows, walls } = this.maze;
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        if (walls[x][y] & 1) rects.push({ x: x - half, y: y - half, w: 1 + t, h: t });
        if (walls[x][y] & 8) rects.push({ x: x - half, y: y - half, w: t, h: 1 + t });
        if (y === rows - 1 && (walls[x][y] & 4)) rects.push({ x: x - half, y: y + 1 - half, w: 1 + t, h: t });
        if (x === cols - 1 && (walls[x][y] & 2)) rects.push({ x: x + 1 - half, y: y - half, w: t, h: 1 + t });
      }
    }
    return rects;
  }

  startRun() {
    this.score = 0; this.totalSteps = 0; this.totalTime = 0; this.coinsTotal = 0;
    this.hearts = 3;
    this.setupLevel(0, true);
    this.state = "playing";
    this.sound.unlock(); this.sound.click();
  }

  say(text, seconds = 3.5) {
    this.message = text;
    this.messageUntil = this.totalTime + this.levelTime + seconds;
  }

  revealAround(cx, cy, depth) {
    const seen = new Set([cellKey(cx, cy)]);
    let frontier = [{ x: cx, y: cy }];
    this.explored.add(cellKey(cx, cy));
    for (let d = 0; d < depth; d++) {
      const next = [];
      for (const c of frontier) {
        for (const n of openNeighbours(this.maze, c.x, c.y)) {
          const k = cellKey(n.x, n.y);
          if (!seen.has(k)) { seen.add(k); this.explored.add(k); next.push(n); }
        }
      }
      frontier = next;
    }
  }

  revealPath(path, depth = 3) {
    for (const c of path) this.revealAround(c.x, c.y, depth);
  }

  cellToPx(x, y) { return { x: this.originX + x * this.cell, y: this.originY + y * this.cell }; }
  pxToCell(px, py) {
    return {
      x: Math.floor((px - this.originX) / this.cell),
      y: Math.floor((py - this.originY) / this.cell),
    };
  }

  setWaypoint(cell) {
    if (cell.x < 0 || cell.y < 0 || cell.x >= this.maze.cols || cell.y >= this.maze.rows) return;
    const pc = this.playerCell;
    const path = findPath(this.maze, pc.x, pc.y, cell.x, cell.y);
    if (!path || path.length < 2) return;
    this.waypoint = { ...cell };
    this.walkPath = path.slice(1);
    this.sound.unlock(); this.sound.click();
    this.burst(cell.x + 0.5, cell.y + 0.5, "#5eead4", 10, 1.6);
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.shake = Math.max(0, this.shake - dt * 3.2);
    this.updateParticles(dt);
    if (this.state !== "playing") return;
    this.levelTime += dt;
    this.lantern -= dt;
    if (this.lantern <= 0) {
      this.lantern = 0;
      this.loseHeart("Your lantern guttered out in the dark.");
      if (this.state === "playing") this.lantern = 30;
    }
    this.updatePlayer(dt);
    this.updateSentries(dt);
    this.checkPickups();
    this.checkExit();
  }

  updatePlayer(dt) {
    const p = this.player;
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    let mx = 0, my = 0;
    if (this.keys.has("left")) mx -= 1;
    if (this.keys.has("right")) mx += 1;
    if (this.keys.has("up")) my -= 1;
    if (this.keys.has("down")) my += 1;
    if (mx || my) { this.walkPath = []; this.waypoint = null; }
    else if (this.walkPath.length) {
      const target = this.walkPath[0];
      const dx = target.x + 0.5 - p.x, dy = target.y + 0.5 - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.09) this.walkPath.shift();
      else {
        // Steer like a person in a corridor: line up with the doorway centre
        // first, then walk through — diagonal corner-cutting wedges on walls.
        const pc = this.playerCell;
        const travelX = target.x !== pc.x;
        if (travelX && Math.abs(dy) > 0.07 && Math.abs(dx) > 0.35) { mx = 0; my = Math.sign(dy); }
        else if (!travelX && Math.abs(dx) > 0.07 && Math.abs(dy) > 0.35) { mx = Math.sign(dx); my = 0; }
        else { mx = dx / d; my = dy / d; }
      }
      if (!this.walkPath.length) this.waypoint = null;
    }
    const wantSprint = this.keys.has("sprint") && (mx || my) && this.stamina > 0.02;
    p.sprinting = !!wantSprint;
    this.stamina = clamp(this.stamina + (p.sprinting ? -dt * 0.34 : dt * 0.22), 0, 1);
    const speed = p.sprinting ? 6.3 : 4.15;
    const len = Math.hypot(mx, my) || 1;
    p.moving = !!(mx || my);
    if (p.moving) {
      p.facing = Math.atan2(my, mx);
      const stepBefore = Math.floor(p.stepPhase);
      p.stepPhase += dt * (p.sprinting ? 11 : 8);
      if (Math.floor(p.stepPhase) !== stepBefore) this.sound.step(p.sprinting);
      this.moveWithCollision(p, (mx / len) * speed * dt, (my / len) * speed * dt, 0.30);
      if (this.rng.chance(0.35)) this.spawnParticle(p.x, p.y + 0.28, "#f59e0b", 0.25, 0.5);
    }
    const pc = this.playerCell;
    if (pc.x !== this.lastCell.x || pc.y !== this.lastCell.y) {
      this.levelSteps++; this.totalSteps++;
      this.lastCell = pc;
      this.revealAround(pc.x, pc.y, 5);
    }
  }

  moveWithCollision(body, dx, dy, radius) {
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      body.x += dx / steps;
      this.resolveWalls(body, radius);
      body.y += dy / steps;
      this.resolveWalls(body, radius);
    }
    body.x = clamp(body.x, radius, this.maze.cols - radius);
    body.y = clamp(body.y, radius, this.maze.rows - radius);
  }

  resolveWalls(body, radius) {
    for (const r of this.wallRects) {
      if (body.x < r.x - radius || body.x > r.x + r.w + radius || body.y < r.y - radius || body.y > r.y + r.h + radius) continue;
      const cx = clamp(body.x, r.x, r.x + r.w);
      const cy = clamp(body.y, r.y, r.y + r.h);
      let ox = body.x - cx, oy = body.y - cy;
      const d2 = ox * ox + oy * oy;
      if (d2 >= radius * radius) continue;
      if (d2 < 1e-9) { oy = -1; ox = 0; }
      const d = Math.sqrt(Math.max(d2, 1e-9));
      body.x = cx + (ox / d) * radius;
      body.y = cy + (oy / d) * radius;
    }
  }

  updateSentries(dt) {
    const pc = this.playerCell;
    const distToPlayer = distanceField(this.maze, pc.x, pc.y);
    for (const s of this.sentries) {
      s.stun = Math.max(0, s.stun - dt);
      if (s.stun > 0) continue;
      const sc = { x: Math.floor(s.x), y: Math.floor(s.y) };
      const mazeDist = distToPlayer[sc.x]?.[sc.y] ?? Infinity;
      const hearRange = this.player.sprinting ? 9 : 6;
      s.mode = mazeDist <= hearRange ? "chase" : "patrol";
      s.repath -= dt;
      if (s.repath <= 0) {
        s.repath = 0.45;
        if (s.mode === "chase") {
          const path = findPath(this.maze, sc.x, sc.y, pc.x, pc.y);
          if (path) s.path = path.slice(1);
        } else if (!s.path.length) {
          const target = {
            x: clamp(s.home.x + this.rng.int(-5, 5), 0, this.maze.cols - 1),
            y: clamp(s.home.y + this.rng.int(-4, 4), 0, this.maze.rows - 1),
          };
          const path = findPath(this.maze, sc.x, sc.y, target.x, target.y);
          if (path) s.path = path.slice(1);
        }
      }
      if (s.path.length) {
        const target = s.path[0];
        const dx = target.x + 0.5 - s.x, dy = target.y + 0.5 - s.y;
        const d = Math.hypot(dx, dy);
        const speed = this.level.sentrySpeed * (s.mode === "chase" ? 1.18 : 0.72);
        if (d < 0.08) s.path.shift();
        else { s.x += (dx / d) * speed * dt; s.y += (dy / d) * speed * dt; }
      }
      const touch = Math.hypot(s.x - this.player.x, s.y - this.player.y);
      if (touch < 0.58 && this.player.invulnerable <= 0) {
        this.score = Math.max(0, this.score - SCORE.sentryHitPenalty);
        this.sound.hit();
        this.flash = 1; this.shake = 1;
        s.stun = 1.6; s.path = [];
        const dx = this.player.x - s.x, dy = this.player.y - s.y, d = Math.hypot(dx, dy) || 1;
        this.moveWithCollision(this.player, (dx / d) * 0.9, (dy / d) * 0.9, 0.30);
        this.loseHeart("A warden's touch burns cold. −" + SCORE.sentryHitPenalty + " score.");
      }
    }
  }

  loseHeart(why) {
    this.hearts -= 1;
    this.player.invulnerable = 2.2;
    if (this.hearts <= 0) {
      this.state = "gameover";
      this.sound.gameOver();
      this.say(why, 8);
    } else {
      this.say(why + " " + this.hearts + (this.hearts === 1 ? " heart" : " hearts") + " left.", 4);
    }
  }

  nearCell(cell, radius = 0.52) {
    return Math.hypot(this.player.x - (cell.x + 0.5), this.player.y - (cell.y + 0.5)) < radius;
  }

  checkPickups() {
    for (const coin of this.coins) {
      if (!coin.taken && this.nearCell(coin)) {
        coin.taken = true; this.levelCoins++; this.coinsTotal++;
        this.score += SCORE.coin;
        this.sound.coin();
        this.burst(coin.x + 0.5, coin.y + 0.5, "#fbbf24", 12, 1.8);
        this.floater(coin.x + 0.5, coin.y, "+" + SCORE.coin, "#fde68a");
      }
    }
    for (const oil of this.oils) {
      if (!oil.taken && this.nearCell(oil)) {
        oil.taken = true;
        this.lantern += 40;
        this.score += SCORE.oil;
        this.sound.oil();
        this.burst(oil.x + 0.5, oil.y + 0.5, "#fb923c", 16, 2);
        this.floater(oil.x + 0.5, oil.y, "+40s lantern", "#fdba74");
        this.say("Lantern oil: +40 seconds of light.", 3);
      }
    }
    for (const trap of this.traps) {
      trap.cooldown = Math.max(0, trap.cooldown - 1 / 60);
      if (trap.armed && trap.cooldown <= 0 && this.nearCell(trap, 0.42)) {
        trap.cooldown = 3;
        this.score = Math.max(0, this.score - SCORE.trapPenalty);
        this.lantern = Math.max(5, this.lantern - 8);
        this.sound.trap();
        this.flash = 0.7; this.shake = 0.7;
        this.burst(trap.x + 0.5, trap.y + 0.5, "#f472b6", 18, 2.4);
        this.floater(trap.x + 0.5, trap.y, "RUNE TRAP −" + SCORE.trapPenalty, "#f9a8d4");
      }
    }
    if (!this.keyTaken && this.nearCell(this.keyCell, 0.6)) {
      this.keyTaken = true;
      this.hasKey = true;
      this.score += SCORE.key;
      this.sound.key();
      this.burst(this.keyCell.x + 0.5, this.keyCell.y + 0.5, "#fbbf24", 34, 3);
      this.floater(this.keyCell.x + 0.5, this.keyCell.y - 0.2, "EMBER KEY +" + SCORE.key, "#fde68a");
      this.say("You hold the Ember Key. The exit portal is open — follow the compass!", 5);
      this.revealAround(this.exit.x, this.exit.y, 2);
    }
  }

  checkExit() {
    if (!this.nearCell(this.exit, 0.55)) return;
    if (!this.hasKey) {
      if (!this.lockedWarnedAt || this.levelTime - this.lockedWarnedAt > 3) {
        this.lockedWarnedAt = this.levelTime;
        this.sound.locked();
        this.say("The portal is sealed. It wants the Ember Key first.", 3.5);
        this.burst(this.exit.x + 0.5, this.exit.y + 0.5, "#67e8f9", 14, 2);
      }
      return;
    }
    const timeBonus = Math.round(this.lantern) * SCORE.timeBonusPerSecond;
    const heartBonus = this.hearts * SCORE.heartBonus;
    this.lastClear = { timeBonus, heartBonus, level: this.levelIndex };
    this.score += SCORE.levelClear + timeBonus + heartBonus;
    this.totalTime += this.levelTime;
    this.sound.portal();
    this.burst(this.exit.x + 0.5, this.exit.y + 0.5, "#67e8f9", 60, 4);
    this.burst(this.exit.x + 0.5, this.exit.y + 0.5, "#fbbf24", 40, 3);
    if (this.levelIndex >= LEVELS.length - 1) {
      this.state = "victory";
      this.sound.victory();
    } else {
      this.state = "levelclear";
      this.sound.levelClear();
    }
  }

  nextLevel() {
    this.setupLevel(this.levelIndex + 1);
    this.state = "playing";
    this.sound.unlock(); this.sound.click();
  }

  grade() {
    if (this.score >= 15000) return "S — Legend of the Labyrinth";
    if (this.score >= 11000) return "A — Master Lantern-Bearer";
    if (this.score >= 8000) return "B — Warden of the Deep";
    if (this.score >= 5000) return "C — Path-Finder";
    return "D — Lucky Wanderer";
  }

  spawnParticle(x, y, color, speed, life) {
    this.particles.push({
      x, y, vx: this.rng.range(-speed, speed), vy: this.rng.range(-speed, speed * 0.4),
      life, maxLife: life, color, size: this.rng.range(0.03, 0.09),
    });
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = this.rng.range(0, Math.PI * 2), v = this.rng.range(speed * 0.3, speed);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4,
        life: this.rng.range(0.4, 1.1), maxLife: 1.1, color, size: this.rng.range(0.04, 0.11),
      });
    }
  }

  floater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 1.6 });
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += dt * 0.7;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= dt * 0.55; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  compassTarget() {
    return this.hasKey ? this.exit : this.keyCell;
  }

  // Deterministic states for screenshots (?shot=play|start|key|win&seed=1).
  // These place the real game mid-run: explored map, HUD, sentries and all.
  applyShotState(name) {
    if (name === "start") {
      this.setupLevel(0, true);
      this.revealPath(findPath(this.maze, this.start.x, this.start.y, this.keyCell.x, this.keyCell.y) || [], 2);
      this.state = "title";
      return;
    }
    if (name === "play") {
      this.score = 1250; this.hearts = 3; this.coinsTotal = 7; this.totalSteps = 96;
      this.setupLevel(1);
      this.hearts = 3;
      const path = findPath(this.maze, this.start.x, this.start.y, this.keyCell.x, this.keyCell.y) || [];
      const at = path[Math.floor(path.length * 0.58)] || this.start;
      this.player.x = at.x + 0.5; this.player.y = at.y + 0.5;
      this.lastCell = { ...at };
      this.revealPath(path.slice(0, Math.floor(path.length * 0.78)), 4);
      const toExit = findPath(this.maze, this.start.x, this.start.y, this.exit.x, this.exit.y) || [];
      this.revealPath(toExit.slice(0, Math.floor(toExit.length * 0.45)), 4);
      this.revealAround(this.keyCell.x, this.keyCell.y, 2);
      let takenCoins = 0;
      for (const coin of this.coins) {
        if (takenCoins < 7) { coin.taken = true; takenCoins++; }
      }
      this.levelCoins = takenCoins;
      this.levelTime = 83; this.levelSteps = 96; this.lantern = 112;
      const ahead = path[Math.min(path.length - 1, Math.floor(path.length * 0.58) + 5)];
      if (ahead) { this.waypoint = { ...ahead }; }
      if (this.sentries[0]) {
        const near = path[Math.max(0, Math.floor(path.length * 0.58) - 4)] || at;
        this.sentries[0].x = near.x + 0.5; this.sentries[0].y = near.y + 0.5;
        this.sentries[0].mode = "chase";
        this.revealAround(near.x, near.y, 2);
      }
      this.say("A warden has your scent — break line of sight around a loop!", 99);
      this.state = "playing";
      return;
    }
    if (name === "key") {
      this.score = 3420; this.coinsTotal = 19; this.totalSteps = 214;
      this.setupLevel(2);
      this.hearts = 3;
      const toKey = findPath(this.maze, this.start.x, this.start.y, this.keyCell.x, this.keyCell.y) || [];
      const toExit = findPath(this.maze, this.keyCell.x, this.keyCell.y, this.exit.x, this.exit.y) || [];
      this.revealPath(toKey, 3);
      this.revealPath(toExit.slice(0, Math.floor(toExit.length * 0.85)), 3);
      const at = toExit[Math.floor(toExit.length * 0.8)] || this.exit;
      this.player.x = at.x + 0.5; this.player.y = at.y + 0.5;
      this.lastCell = { ...at };
      this.hasKey = true; this.keyTaken = true;
      let takenCoins = 0;
      for (const coin of this.coins) {
        if (takenCoins < 12) { coin.taken = true; takenCoins++; }
      }
      this.levelCoins = takenCoins;
      this.levelTime = 127; this.levelSteps = 148; this.lantern = 96;
      this.say("Ember Key in hand — the portal is open. Run!", 99);
      this.state = "playing";
      return;
    }
    if (name === "win") {
      this.score = 12840; this.coinsTotal = 71; this.totalSteps = 812; this.totalTime = 689;
      this.setupLevel(4);
      this.hearts = 4;
      for (let x = 0; x < this.maze.cols; x++)
        for (let y = 0; y < this.maze.rows; y++) this.explored.add(cellKey(x, y));
      this.player.x = this.exit.x + 0.5; this.player.y = this.exit.y + 0.5;
      this.hasKey = true; this.keyTaken = true;
      this.levelTime = 164; this.levelSteps = 203; this.lantern = 58;
      this.lastClear = { timeBonus: 232, heartBonus: 1000, level: 4 };
      this.state = "victory";
    }
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}
