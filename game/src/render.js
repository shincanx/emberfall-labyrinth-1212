// Canvas rendering for Emberfall Labyrinth: maze, fog-of-war, minimap, HUD, overlays.
// Everything is drawn with code — no image assets — so the screenshots are the game itself.

import { VIEW, formatTime } from "./game.js";
import { cellKey, distanceField } from "./maze.js";
import { tileHash } from "./rng.js";

const FONT_TITLE = "Georgia, 'Times New Roman', serif";
const FONT_UI = "'Trebuchet MS', Verdana, sans-serif";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = "rgba(8,20,26,0.88)", stroke = "rgba(94,234,212,0.35)") {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = "left", font = FONT_UI, weight = "bold") {
  ctx.font = weight + " " + size + "px " + font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function getButtons(game) {
  const cx = VIEW.mazeX + VIEW.mazeW / 2;
  if (game.state === "title") return [
    { id: "start", label: "▶  ENTER THE LABYRINTH", x: cx - 190, y: 548, w: 380, h: 56 },
    { id: "help", label: "HOW TO PLAY", x: cx - 130, y: 618, w: 260, h: 42 },
  ];
  if (game.state === "help") return [{ id: "back", label: "BACK", x: cx - 110, y: 640, w: 220, h: 48 }];
  if (game.state === "paused") return [
    { id: "resume", label: "RESUME", x: cx - 150, y: 430, w: 300, h: 52 },
    { id: "restart", label: "RESTART RUN", x: cx - 150, y: 496, w: 300, h: 48 },
  ];
  if (game.state === "levelclear") return [{ id: "next", label: "DESCEND DEEPER  ▶", x: cx - 190, y: 540, w: 380, h: 56 }];
  if (game.state === "gameover" || game.state === "victory") return [
    { id: "restart", label: "▶  PLAY AGAIN", x: cx - 170, y: 606, w: 340, h: 54 },
  ];
  return [
    { id: "pause", label: "❚❚", x: 1196, y: 18, w: 56, h: 44 },
    { id: "mute", label: game.sound.muted ? "MUTE ✕" : "SOUND ♪", x: 1086, y: 18, w: 100, h: 44 },
  ];
}

export function drawGame(ctx, game, now) {
  const t = now / 1000;
  ctx.save();
  if (game.shake > 0) {
    const s = game.shake * 7;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, game, t);
  drawHeader(ctx, game);
  drawMaze(ctx, game, t);
  drawSidePanel(ctx, game, t);
  drawFooter(ctx, game);
  drawOverlay(ctx, game, t);
  if (game.flash > 0) {
    ctx.fillStyle = "rgba(244,63,94," + (game.flash * 0.22) + ")";
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  ctx.restore();
}

function drawBackground(ctx, game, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, "#08131d");
  g.addColorStop(0.55, "#071018");
  g.addColorStop(1, "#04070c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (let i = 0; i < 90; i++) {
    const x = tileHash(i, 7, 1) * VIEW.width;
    const y = tileHash(i, 13, 2) * VIEW.height;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = "rgba(153,246,228," + (0.10 * tw) + ")";
    ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  const glow = ctx.createRadialGradient(470, 420, 60, 470, 420, 640);
  glow.addColorStop(0, "rgba(20,110,100,0.20)");
  glow.addColorStop(1, "rgba(20,110,100,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function hudChip(ctx, x, y, label, value, color) {
  panel(ctx, x, y, 128, 52, "rgba(8,22,28,0.92)", "rgba(94,234,212,0.28)");
  text(ctx, label, x + 64, y + 15, 11, "#7fb5aa", "center");
  text(ctx, value, x + 64, y + 36, 21, color, "center");
}

function drawHeader(ctx, game) {
  text(ctx, "🔥 EMBERFALL LABYRINTH", 30, 32, 27, "#fde68a", "left", FONT_TITLE);
  text(ctx, game.level.name + "   ·   depth " + (game.levelIndex + 1) + " of 5", 32, 64, 15, "#8fd8c8", "left", FONT_UI, "normal");
  hudChip(ctx, 452, 16, "⏱ TIME", formatTime(game.levelTime), "#e0f2fe");
  hudChip(ctx, 592, 16, "👣 STEPS", String(game.levelSteps), "#e0f2fe");
  hudChip(ctx, 732, 16, "★ SCORE", String(game.score), "#fde68a");
  hudChip(ctx, 872, 16, "♥ HEARTS", "♥".repeat(Math.max(0, game.hearts)) || "—", "#fda4af");
  for (const b of getButtons(game)) {
    if (b.y > 100) continue;
    const hover = game.mouse.x >= b.x && game.mouse.x <= b.x + b.w && game.mouse.y >= b.y && game.mouse.y <= b.y + b.h;
    panel(ctx, b.x, b.y, b.w, b.h, hover ? "rgba(20,60,58,0.95)" : "rgba(8,22,28,0.92)", "rgba(94,234,212,0.45)");
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 14, "#ccfbf1", "center");
  }
}

function drawMaze(ctx, game, t) {
  const { maze, cell } = game;
  const pal = game.level.palette;
  const ox = game.originX, oy = game.originY;
  const mw = cell * maze.cols, mh = cell * maze.rows;
  panel(ctx, ox - 12, oy - 12, mw + 24, mh + 24, "rgba(4,12,16,0.96)", pal.accent + "66");
  ctx.save();
  roundRect(ctx, ox, oy, mw, mh, 6);
  ctx.clip();
  // Floors: explored stone glows warm, unexplored stays in blue-black fog.
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      const seen = game.explored.has(cellKey(x, y));
      const px = ox + x * cell, py = oy + y * cell;
      ctx.fillStyle = seen ? ((x + y) % 2 ? pal.floor : pal.floorAlt) : "#0c1a29"; // fog floor, still readable
      ctx.fillRect(px, py, cell + 1, cell + 1);
      if (seen) {
        const h = tileHash(x, y, game.levelIndex + 3);
        ctx.fillStyle = "rgba(255,255,255,0.045)";
        ctx.fillRect(px + 3 + h * (cell - 10), py + 4 + ((h * 7) % 1) * (cell - 10), 3, 3);
        if (h > 0.86) {
          ctx.strokeStyle = "rgba(94,234,212,0.20)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.22, h * 6, h * 6 + 4.2);
          ctx.stroke();
        }
      }
    }
  }
  drawWaypointPath(ctx, game, t);
  drawWalls(ctx, game, t);
  drawItems(ctx, game, t); // items and labels draw over walls so key/coins always read
  drawExitPortal(ctx, game, t); // portal beacon draws over walls so EXIT always reads
  for (const s of game.sentries) drawSentry(ctx, game, s, t);
  drawPlayer(ctx, game, t);
  drawParticles(ctx, game);
  // Lantern light: a warm pool around the bearer, fog closing in beyond it.
  const pp = game.cellToPx(game.player.x, game.player.y);
  const flicker = 1 + Math.sin(t * 11) * 0.018 + Math.sin(t * 23) * 0.012;
  const radius = cell * (5.6 + Math.min(1.6, game.lantern / 110)) * flicker;
  const light = ctx.createRadialGradient(pp.x, pp.y, cell * 0.4, pp.x, pp.y, radius);
  light.addColorStop(0, "rgba(255,190,80,0.20)");
  light.addColorStop(0.55, "rgba(255,160,60,0.07)");
  light.addColorStop(1, "rgba(2,6,12,0.26)");
  ctx.fillStyle = light;
  ctx.fillRect(ox, oy, mw, mh);
  ctx.restore();
  // Toast message over the maze foot.
  if (game.message && (game.totalTime + game.levelTime) < game.messageUntil && game.state === "playing") {
    const w = Math.min(mw - 40, 30 + game.message.length * 8.2);
    panel(ctx, ox + (mw - w) / 2, oy + mh - 46, w, 36, "rgba(6,18,22,0.92)", "rgba(251,191,36,0.55)");
    text(ctx, game.message, ox + mw / 2, oy + mh - 27, 15, "#fde68a", "center");
  }
}

function drawWalls(ctx, game, t) {
  const { maze, cell } = game;
  const pal = game.level.palette;
  const ox = game.originX, oy = game.originY;
  const segments = [];
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      const seen = game.explored.has(cellKey(x, y));
      const w = maze.walls[x][y];
      if (w & 1) segments.push({ x1: x, y1: y, x2: x + 1, y2: y, seen });
      if (w & 8) segments.push({ x1: x, y1: y, x2: x, y2: y + 1, seen });
      if (y === maze.rows - 1 && (w & 4)) segments.push({ x1: x, y1: y + 1, x2: x + 1, y2: y + 1, seen });
      if (x === maze.cols - 1 && (w & 2)) segments.push({ x1: x + 1, y1: y, x2: x + 1, y2: y + 1, seen });
    }
  }
  ctx.lineCap = "round";
  for (const pass of [0, 1]) {
    for (const s of segments) {
      if (pass === 0) {
        ctx.strokeStyle = s.seen ? pal.wall : "#1e3852"; // unexplored walls stay visible in fog
        ctx.lineWidth = cell * 0.40;
      } else {
        ctx.strokeStyle = s.seen ? pal.wallTop : "#305671";
        ctx.lineWidth = cell * 0.20;
      }
      ctx.beginPath();
      ctx.moveTo(ox + s.x1 * cell, oy + s.y1 * cell);
      ctx.lineTo(ox + s.x2 * cell, oy + s.y2 * cell);
      ctx.stroke();
    }
  }
  // Mossy glints on explored wall tops.
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      if (!game.explored.has(cellKey(x, y))) continue;
      const h = tileHash(x, y, 41);
      if (h < 0.72) continue;
      ctx.fillStyle = "rgba(110,231,183," + (0.25 + 0.2 * Math.sin(t * 2 + h * 9)) + ")";
      ctx.beginPath();
      ctx.arc(ox + (x + 0.15 + h * 0.7) * cell, oy + y * cell, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWaypointPath(ctx, game, t) {
  if (!game.waypoint) return;
  const cell = game.cell;
  ctx.save();
  ctx.strokeStyle = "rgba(94,234,212,0.75)";
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 9]);
  ctx.lineDashOffset = -t * 26;
  ctx.beginPath();
  const start = game.cellToPx(game.player.x, game.player.y);
  ctx.moveTo(start.x, start.y);
  for (const c of game.walkPath) {
    const p = game.cellToPx(c.x + 0.5, c.y + 0.5);
    ctx.lineTo(p.x, p.y);
  }
  const wp = game.cellToPx(game.waypoint.x + 0.5, game.waypoint.y + 0.5);
  ctx.lineTo(wp.x, wp.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 1 + Math.sin(t * 6) * 0.18;
  ctx.strokeStyle = "#5eead4";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(wp.x, wp.y, cell * 0.34 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#5eead4";
  ctx.beginPath(); ctx.arc(wp.x, wp.y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function glowDot(ctx, x, y, r, color, alpha = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawItems(ctx, game, t) {
  const cell = game.cell;
  for (const coin of game.coins) {
    if (coin.taken || !game.explored.has(cellKey(coin.x, coin.y))) continue;
    const p = game.cellToPx(coin.x + 0.5, coin.y + 0.5 + Math.sin(t * 3.4 + coin.phase) * 0.05);
    const squash = Math.abs(Math.cos(t * 3 + coin.phase));
    glowDot(ctx, p.x, p.y, cell * 0.55, "#fbbf24", 0.30);
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, cell * 0.20 * (0.35 + squash * 0.65), cell * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, cell * 0.11 * (0.35 + squash * 0.65), cell * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const oil of game.oils) {
    if (oil.taken || !game.explored.has(cellKey(oil.x, oil.y))) continue;
    const p = game.cellToPx(oil.x + 0.5, oil.y + 0.5);
    glowDot(ctx, p.x, p.y, cell * 0.7, "#fb923c", 0.4);
    ctx.fillStyle = "#9a3412";
    roundRect(ctx, p.x - cell * 0.16, p.y - cell * 0.10, cell * 0.32, cell * 0.38, 5); ctx.fill();
    ctx.fillStyle = "#fdba74";
    roundRect(ctx, p.x - cell * 0.10, p.y - cell * 0.24, cell * 0.20, cell * 0.16, 3); ctx.fill();
    text(ctx, "🪔", p.x, p.y + cell * 0.10, cell * 0.34, "#fff7ed", "center");
  }
  for (const trap of game.traps) {
    if (!game.explored.has(cellKey(trap.x, trap.y))) continue;
    const p = game.cellToPx(trap.x + 0.5, trap.y + 0.5);
    const armed = trap.cooldown <= 0;
    ctx.strokeStyle = armed ? "rgba(244,114,182," + (0.65 + 0.3 * Math.sin(t * 5 + trap.phase)) + ")" : "rgba(244,114,182,0.25)";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(p.x, p.y, cell * 0.30, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = trap.phase + (i * Math.PI * 2) / 3 + t * (armed ? 0.7 : 0.1);
      const x1 = p.x + Math.cos(a) * cell * 0.30, y1 = p.y + Math.sin(a) * cell * 0.30;
      const x2 = p.x + Math.cos(a + 2.4) * cell * 0.30, y2 = p.y + Math.sin(a + 2.4) * cell * 0.30;
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    text(ctx, "✦", p.x, p.y + 1, cell * 0.4, armed ? "#f9a8d4" : "#9d6b86", "center");
  }
  if (!game.keyTaken) {
    const seen = game.explored.has(cellKey(game.keyCell.x, game.keyCell.y));
    const p = game.cellToPx(game.keyCell.x + 0.5, game.keyCell.y + 0.5 + Math.sin(t * 2.6) * 0.07);
    if (seen) {
      glowDot(ctx, p.x, p.y, cell * 1.15, "#f59e0b", 0.55);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(t * 2.2) * 0.22 - 0.5);
      ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = cell * 0.11; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(-cell * 0.16, 0, cell * 0.17, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-cell * 0.02, 0); ctx.lineTo(cell * 0.34, 0);
      ctx.moveTo(cell * 0.22, 0); ctx.lineTo(cell * 0.22, cell * 0.16);
      ctx.moveTo(cell * 0.34, 0); ctx.lineTo(cell * 0.34, cell * 0.20);
      ctx.stroke();
      ctx.restore();
      text(ctx, "EMBER KEY", p.x, game.keyCell.y === 0 ? p.y + cell * 0.72 : p.y - cell * 0.62, 12, "#fde68a", "center");
    }
  }
}

function drawExitPortal(ctx, game, t) {
  const cell = game.cell;
  const p = game.cellToPx(game.exit.x + 0.5, game.exit.y + 0.5);
  const open = game.hasKey;
  // Beacon: the way out is always findable, even through fog.
  const beam = ctx.createLinearGradient(p.x, p.y - cell * 3.2, p.x, p.y);
  beam.addColorStop(0, "rgba(103,232,249,0)");
  beam.addColorStop(1, open ? "rgba(103,232,249,0.34)" : "rgba(103,232,249,0.16)");
  ctx.fillStyle = beam;
  ctx.fillRect(p.x - cell * 0.30, p.y - cell * 3.2, cell * 0.60, cell * 3.2);
  glowDot(ctx, p.x, p.y, cell * (open ? 1.7 : 1.25), open ? "#22d3ee" : "#0e7490", open ? 0.65 : 0.4);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = i % 2 ? "rgba(165,243,252,0.9)" : "rgba(34,211,238,0.9)";
    ctx.lineWidth = 3.2 - i * 0.6;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, cell * (0.40 - i * 0.09), cell * (0.46 - i * 0.09), 0,
      t * (1.6 + i * 0.7) + i * 2.1, t * (1.6 + i * 0.7) + i * 2.1 + 4.4);
    ctx.stroke();
  }
  ctx.fillStyle = open ? "rgba(207,250,254,0.95)" : "rgba(8,47,73,0.92)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y, cell * 0.17, cell * 0.23, 0, 0, Math.PI * 2); ctx.fill();
  const labelY = game.exit.y === 0 ? p.y + cell * 0.85 : p.y - cell * 0.78;
  const labelX = Math.max(game.originX + 42, Math.min(game.originX + game.maze.cols * cell - 42, p.x));
  text(ctx, open ? "EXIT ▸" : "🔒 EXIT", labelX, labelY, 13, open ? "#a5f3fc" : "#7dd3fc", "center");
  // Start marker.
  const s = game.cellToPx(game.start.x + 0.5, game.start.y + 0.5);
  ctx.strokeStyle = "rgba(167,243,208,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(s.x, s.y, cell * 0.34, 0, Math.PI * 2); ctx.stroke();
  text(ctx, "START", s.x, s.y + cell * 0.62, 10, "rgba(167,243,208,0.8)", "center");
}

function drawSentry(ctx, game, s, t) {
  const cell = game.cell;
  const sc = { x: Math.floor(s.x), y: Math.floor(s.y) };
  const nearPlayer = Math.hypot(s.x - game.player.x, s.y - game.player.y) < 4.5;
  if (!game.explored.has(cellKey(sc.x, sc.y)) && !nearPlayer) return;
  const p = game.cellToPx(s.x, s.y + Math.sin(t * 4 + s.phase) * 0.05);
  const chase = s.mode === "chase" && s.stun <= 0;
  glowDot(ctx, p.x, p.y, cell * 0.95, chase ? "#e11d48" : "#a21caf", chase ? 0.55 : 0.35);
  ctx.fillStyle = s.stun > 0 ? "#6d28d9" : chase ? "#9f1239" : "#701a75";
  ctx.beginPath();
  ctx.arc(p.x, p.y - cell * 0.08, cell * 0.30, Math.PI, 0);
  const waves = 4;
  for (let i = 0; i <= waves; i++) {
    const wx = p.x + cell * 0.30 - (i / waves) * cell * 0.60;
    const wy = p.y + cell * 0.30 + Math.sin(t * 9 + s.phase + i * 1.7) * cell * 0.05;
    ctx.lineTo(wx, wy);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = chase ? "#fda4af" : "#e879f9";
  ctx.lineWidth = 2; ctx.stroke();
  const lookX = Math.sign(game.player.x - s.x) * cell * 0.05;
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#fff1f2";
    ctx.beginPath(); ctx.arc(p.x + side * cell * 0.13 + lookX, p.y - cell * 0.12, cell * 0.085, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#881337";
    ctx.beginPath(); ctx.arc(p.x + side * cell * 0.13 + lookX * 1.6, p.y - cell * 0.12, cell * 0.04, 0, Math.PI * 2); ctx.fill();
  }
  if (chase) text(ctx, "!", p.x, p.y - cell * 0.62, 20, "#fda4af", "center");
  if (s.stun > 0) text(ctx, "✦ ✦", p.x, p.y - cell * 0.58, 13, "#ddd6fe", "center");
}

function drawPlayer(ctx, game, t) {
  const cell = game.cell;
  const p = game.cellToPx(game.player.x, game.player.y);
  const bob = game.player.moving ? Math.abs(Math.sin(game.player.stepPhase * Math.PI)) * cell * 0.07 : Math.sin(t * 2.4) * cell * 0.02;
  if (game.player.invulnerable > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + cell * 0.34, cell * 0.30, cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(p.x, p.y - cell * 0.4, p.x, p.y + cell * 0.4);
  cloak.addColorStop(0, "#f59e0b");
  cloak.addColorStop(1, "#b45309");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - cell * 0.42 - bob);
  ctx.quadraticCurveTo(p.x + cell * 0.36, p.y - cell * 0.05 - bob, p.x + cell * 0.30, p.y + cell * 0.36);
  ctx.quadraticCurveTo(p.x, p.y + cell * 0.24, p.x - cell * 0.30, p.y + cell * 0.36);
  ctx.quadraticCurveTo(p.x - cell * 0.36, p.y - cell * 0.05 - bob, p.x, p.y - cell * 0.42 - bob);
  ctx.fill();
  ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 2; ctx.stroke();
  // Hooded face.
  ctx.fillStyle = "#451a03";
  ctx.beginPath(); ctx.arc(p.x, p.y - cell * 0.16 - bob, cell * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffedd5";
  ctx.beginPath(); ctx.arc(p.x, p.y - cell * 0.13 - bob, cell * 0.13, 0, Math.PI * 2); ctx.fill();
  const lookX = Math.cos(game.player.facing) * cell * 0.045;
  const lookY = Math.sin(game.player.facing) * cell * 0.03;
  ctx.fillStyle = "#1c0a00";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(p.x + side * cell * 0.055 + lookX, p.y - cell * 0.14 - bob + lookY, cell * 0.022 + 1, 0, Math.PI * 2); ctx.fill();
  }
  // Lantern in hand, swinging as you walk.
  const swing = Math.sin(game.player.stepPhase * Math.PI) * cell * 0.08;
  const lx = p.x + Math.cos(game.player.facing) * cell * 0.34;
  const ly = p.y + cell * 0.10 + swing * 0.4 - bob * 0.5;
  glowDot(ctx, lx, ly, cell * 0.85, "#fbbf24", 0.65);
  ctx.strokeStyle = "#78350f"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(p.x + cell * 0.16, p.y + cell * 0.02 - bob); ctx.lineTo(lx, ly - cell * 0.12); ctx.stroke();
  ctx.fillStyle = "#451a03";
  roundRect(ctx, lx - cell * 0.11, ly - cell * 0.13, cell * 0.22, cell * 0.27, 4); ctx.fill();
  ctx.fillStyle = "#fde68a";
  roundRect(ctx, lx - cell * 0.07, ly - cell * 0.08, cell * 0.14, cell * 0.17, 3); ctx.fill();
  if (game.hasKey) text(ctx, "🗝", p.x + cell * 0.34, p.y - cell * 0.44 - bob, cell * 0.42, "#fde68a", "center");
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, game) {
  const cell = game.cell;
  for (const p of game.particles) {
    const px = game.cellToPx(p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px.x, px.y, Math.max(1.2, p.size * cell), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of game.floaters) {
    const px = game.cellToPx(f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.life);
    text(ctx, f.text, px.x, px.y, 16, f.color, "center");
  }
  ctx.globalAlpha = 1;
}

function drawSidePanel(ctx, game, t) {
  const x = VIEW.panelX, w = 316;
  panel(ctx, x, 84, w, 652, "rgba(7,18,24,0.92)", "rgba(94,234,212,0.32)");
  drawMinimap(ctx, game, t, x + 16, 98, w - 32, 224);
  drawObjective(ctx, game, t, x + 16, 334, w - 32);
  drawMeters(ctx, game, x + 16, 456, w - 32);
  drawLegend(ctx, game, x + 16, 594, w - 32);
}

function drawMinimap(ctx, game, t, x, y, w, h) {
  const { maze } = game;
  const pct = Math.round(game.exploredFraction * 100);
  text(ctx, "🗺 MAP — fills as you explore", x, y + 10, 14, "#99f6e4", "left");
  text(ctx, pct + "%", x + w, y + 10, 16, "#fde68a", "right");
  const mapY = y + 26, mapH = h - 26;
  panel(ctx, x, mapY, w, mapH, "rgba(3,10,15,0.96)", "rgba(94,234,212,0.25)");
  const cw = w / maze.cols, ch = mapH / maze.rows;
  for (let cx = 0; cx < maze.cols; cx++) {
    for (let cy = 0; cy < maze.rows; cy++) {
      if (!game.explored.has(cellKey(cx, cy))) continue;
      ctx.fillStyle = (cx + cy) % 2 ? "#14532d" : "#166534";
      ctx.fillStyle = (cx + cy) % 2 ? "#1e7d70" : "#239483";
      ctx.fillRect(x + cx * cw + 0.5, mapY + cy * ch + 0.5, cw - 1, ch - 1);
    }
  }
  // Explored walls on the minimap so corridors read as corridors.
  ctx.strokeStyle = "rgba(94,234,212,0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let cx = 0; cx < maze.cols; cx++) {
    for (let cy = 0; cy < maze.rows; cy++) {
      if (!game.explored.has(cellKey(cx, cy))) continue;
      const walls = maze.walls[cx][cy];
      const px = x + cx * cw, py = mapY + cy * ch;
      if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cw, py); }
      if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + ch); }
      if (walls & 4) { ctx.moveTo(px, py + ch); ctx.lineTo(px + cw, py + ch); }
      if (walls & 2) { ctx.moveTo(px + cw, py); ctx.lineTo(px + cw, py + ch); }
    }
  }
  ctx.stroke();
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + (cx + 0.5) * cw, mapY + (cy + 0.5) * ch, r, 0, Math.PI * 2); ctx.fill();
  };
  dot(game.start.x, game.start.y, "#a7f3d0", 3);
  if (!game.keyTaken && game.explored.has(cellKey(game.keyCell.x, game.keyCell.y))) dot(game.keyCell.x, game.keyCell.y, "#fbbf24", 4.5);
  for (const s of game.sentries) {
    const sc = { x: Math.floor(s.x), y: Math.floor(s.y) };
    if (game.explored.has(cellKey(sc.x, sc.y))) dot(sc.x, sc.y, "#f472b6", 3.6);
  }
  // Exit always marked; player pulses.
  dot(game.exit.x, game.exit.y, "#22d3ee", 5 + Math.sin(t * 5) * 1.2);
  text(ctx, "EXIT", Math.max(x + 16, Math.min(x + w - 16, x + (game.exit.x + 0.5) * cw)), mapY + (game.exit.y + 0.5) * ch - 11, 9, "#a5f3fc", "center");
  const pp = { x: x + game.player.x * cw, y: mapY + game.player.y * ch };
  glowDot(ctx, pp.x, pp.y, 16, "#f59e0b", 0.7);
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath(); ctx.arc(pp.x, pp.y, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff7ed"; ctx.lineWidth = 1.6; ctx.stroke();
  if (game.waypoint) dot(game.waypoint.x, game.waypoint.y, "#5eead4", 3.4);
}

function drawObjective(ctx, game, t, x, y, w) {
  panel(ctx, x, y, w, 106, "rgba(10,26,30,0.95)", game.hasKey ? "rgba(34,211,238,0.6)" : "rgba(251,191,36,0.5)");
  text(ctx, game.hasKey ? "◎ OBJECTIVE — REACH THE EXIT" : "◎ OBJECTIVE — FIND THE KEY", x + 14, y + 22, 14, game.hasKey ? "#a5f3fc" : "#fde68a", "left");
  text(ctx, game.hasKey ? "The portal is open. Wardens know it too." : "The portal stays sealed without the key.", x + 14, y + 46, 13, "#b7d8d2", "left", FONT_UI, "normal");
  // Compass: direction + maze-step distance to the current objective.
  const target = game.compassTarget();
  const pc = game.playerCell;
  const dist = distanceField(game.maze, pc.x, pc.y)[target.x][target.y];
  const angle = Math.atan2(target.y + 0.5 - game.player.y, target.x + 0.5 - game.player.x);
  const cx = x + 42, cy = y + 78;
  ctx.strokeStyle = "rgba(153,246,228,0.6)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.fillStyle = game.hasKey ? "#22d3ee" : "#fbbf24";
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, (Number.isFinite(dist) ? dist : "—") + " steps", x + 78, cy - 8, 17, "#e0f2fe", "left");
  text(ctx, game.hasKey ? "to the glowing portal" : "to the Ember Key (as the maze winds)", x + 78, cy + 13, 12, "#8fb3ab", "left", FONT_UI, "normal");
}

function meter(ctx, x, y, w, label, fraction, color, valueText) {
  text(ctx, label, x, y, 12.5, "#9fc9c0", "left");
  text(ctx, valueText, x + w, y, 12.5, "#e0f2fe", "right");
  roundRect(ctx, x, y + 10, w, 12, 6);
  ctx.fillStyle = "rgba(255,255,255,0.10)"; ctx.fill();
  const fw = Math.max(0, Math.min(1, fraction)) * w;
  if (fw > 2) {
    roundRect(ctx, x, y + 10, fw, 12, 6);
    ctx.fillStyle = color; ctx.fill();
  }
}

function drawMeters(ctx, game, x, y, w) {
  const lanternFrac = game.lantern / game.level.lanternSeconds;
  meter(ctx, x, y, w, "🪔 LANTERN OIL", lanternFrac,
    game.lantern < 25 ? "#f43f5e" : "#f59e0b", formatTime(game.lantern) + " of light");
  meter(ctx, x, y + 44, w, "⚡ SPRINT (hold Shift)", game.stamina, "#38bdf8", Math.round(game.stamina * 100) + "%");
  const coinsLeft = game.coins.filter((c) => !c.taken).length;
  text(ctx, "🪙 Coins  " + game.levelCoins + " / " + game.coins.length + "   (" + coinsLeft + " still hidden)", x, y + 96, 14, "#fde68a", "left");
  text(ctx, game.hasKey ? "🗝 Ember Key: IN HAND" : "🗝 Ember Key: not yet found", x, y + 120, 14, game.hasKey ? "#a5f3fc" : "#cbd5e1", "left");
}

function drawLegend(ctx, game, x, y, w) {
  text(ctx, "LEGEND", x, y, 12, "#7fb5aa", "left");
  const rows = [
    ["#fbbf24", "You, the lantern-bearer"],
    ["#22d3ee", "Exit portal (sealed without key)"],
    ["#f472b6", "Warden — patrols, chases, burns a heart"],
    ["#f9a8d4", "Rune trap — costs score + lantern oil"],
  ];
  rows.forEach(([color, label], i) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 8, y + 23 + i * 22, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, x + 24, y + 23 + i * 22, 13, "#c7ddd8", "left", FONT_UI, "normal");
  });
  text(ctx, "Depth " + (game.levelIndex + 1) + " / 5  ·  " + "◆".repeat(game.levelIndex + 1) + "◇".repeat(4 - game.levelIndex), x, y + 117, 14, "#99f6e4", "left");
}

function drawFooter(ctx, game) {
  text(ctx, "WASD / ←↑↓→ move   ·   Click a corridor to walk there   ·   Shift sprint   ·   P pause   ·   R restart   ·   M mute   ·   H help",
    470, 772, 14.5, "#8fb3ab", "center", FONT_UI, "normal");
  text(ctx, "Run: " + formatTime(game.totalTime + game.levelTime) + " · " + game.totalSteps + " steps · " + game.coinsTotal + " coins",
    1252, 772, 13, "#7fb5aa", "right", FONT_UI, "normal");
}

function drawButtons(ctx, game) {
  for (const b of getButtons(game)) {
    if (b.y <= 100) continue;
    const hover = game.mouse.x >= b.x && game.mouse.x <= b.x + b.w && game.mouse.y >= b.y && game.mouse.y <= b.y + b.h;
    const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    grad.addColorStop(0, hover ? "#f59e0b" : "#b45309");
    grad.addColorStop(1, hover ? "#d97706" : "#92400e");
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 19, "#fff7ed", "center");
  }
}

function overlayPanel(ctx, game, title, titleColor) {
  const cx = VIEW.mazeX + VIEW.mazeW / 2;
  ctx.fillStyle = "rgba(3,8,13,0.55)";
  ctx.fillRect(VIEW.mazeX - 12, VIEW.mazeY - 12, VIEW.mazeW + 24, VIEW.mazeH + 24);
  panel(ctx, cx - 340, 150, 680, 520, "rgba(6,17,23,0.94)", "rgba(251,191,36,0.55)");
  text(ctx, title, cx, 208, 40, titleColor, "center", FONT_TITLE);
  return cx;
}

function drawOverlay(ctx, game, t) {
  const cx = VIEW.mazeX + VIEW.mazeW / 2;
  if (game.state === "playing") return;
  if (game.state === "title") {
    ctx.fillStyle = "rgba(3,8,13,0.38)";
    ctx.fillRect(VIEW.mazeX - 12, VIEW.mazeY - 12, VIEW.mazeW + 24, VIEW.mazeH + 24);
    panel(ctx, cx - 350, 138, 700, 548, "rgba(6,17,23,0.92)", "rgba(251,191,36,0.6)");
    text(ctx, "🔥", cx, 196, 44, "#fbbf24", "center");
    text(ctx, "EMBERFALL", cx, 252, 58, "#fde68a", "center", FONT_TITLE);
    text(ctx, "L A B Y R I N T H", cx, 302, 30, "#5eead4", "center", FONT_TITLE);
    const lines = [
      "Five drowned depths. One lantern. One Ember Key per depth.",
      "Explore to fill your map, outrun the wardens, feed your lantern,",
      "and reach the glowing exit portal before the dark does.",
      "",
      "⏱ Timed & counted: every run tracks time, steps, coins and score.",
      "🗺 Fog-of-war: corridors appear on your map only once you walk them.",
      "👁 Wardens hear a sprint — loops in the maze are how you shake them.",
    ];
    lines.forEach((line, i) => text(ctx, line, cx, 352 + i * 27, 16.5, i < 3 ? "#d7ece8" : "#a7c9c2", "center", FONT_UI, i < 3 ? "normal" : "bold"));
    drawButtons(ctx, game);
    return;
  }
  if (game.state === "help") {
    overlayPanel(ctx, game, "HOW TO PLAY", "#fde68a");
    const rows = [
      ["Move", "WASD or arrow keys — or click any corridor and you pathfind there"],
      ["Sprint", "Hold Shift. Faster, but wardens hear you from farther away"],
      ["Goal", "Find the Ember Key 🗝, then reach the cyan EXIT portal"],
      ["Map", "Fog-of-war: explored corridors fill the minimap (right panel)"],
      ["Lantern", "Oil drains with time; grab 🪔 flasks for +40 seconds of light"],
      ["Wardens", "Pink ghosts patrol and chase. A touch costs a heart + score"],
      ["Traps", "Pink rune circles cost score and lantern oil. Step around them"],
      ["Coins", "Gold coins are optional score — dead ends hide the best loot"],
      ["Depths", "Clear a depth to descend: bigger mazes, more wardens, new colours"],
      ["Keys", "P pause · R restart · M mute · H help · Enter confirm"],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, cx - 300, 268 + i * 36, 16, "#fbbf24", "left");
      text(ctx, v, cx - 190, 268 + i * 36, 15, "#d7ece8", "left", FONT_UI, "normal");
    });
    drawButtons(ctx, game);
    return;
  }
  if (game.state === "paused") {
    overlayPanel(ctx, game, "PAUSED", "#99f6e4");
    text(ctx, "The lantern waits. " + game.level.name, cx, 300, 18, "#d7ece8", "center", FONT_UI, "normal");
    text(ctx, "Time " + formatTime(game.levelTime) + "  ·  Steps " + game.levelSteps + "  ·  Score " + game.score + "  ·  Map " + Math.round(game.exploredFraction * 100) + "%", cx, 344, 17, "#a7c9c2", "center");
    drawButtons(ctx, game);
    return;
  }
  if (game.state === "levelclear") {
    overlayPanel(ctx, game, "DEPTH CLEARED!", "#a5f3fc");
    const c = game.lastClear || { timeBonus: 0, heartBonus: 0 };
    const rows = [
      ["Depth", game.level.name],
      ["Time", formatTime(game.levelTime) + "  (" + game.levelSteps + " steps)"],
      ["Coins", game.levelCoins + " / " + game.coins.length],
      ["Map explored", Math.round(game.exploredFraction * 100) + "%"],
      ["Lantern bonus", "+" + c.timeBonus],
      ["Heart bonus", "+" + c.heartBonus],
      ["Score", String(game.score)],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, cx - 190, 292 + i * 34, 17, "#8fb3ab", "left");
      text(ctx, v, cx + 190, 292 + i * 34, 17, "#fde68a", "right");
    });
    drawButtons(ctx, game);
    return;
  }
  if (game.state === "gameover" || game.state === "victory") {
    const win = game.state === "victory";
    overlayPanel(ctx, game, win ? "🏆 YOU ESCAPED!" : "THE DARK WINS", win ? "#fde68a" : "#fda4af");
    text(ctx, win ? "All five depths cleared. The Emberfall is yours." : "Depth " + (game.levelIndex + 1) + " keeps its key… this time.",
      cx, 262, 17, "#d7ece8", "center", FONT_UI, "normal");
    const rows = [
      ["Final score", String(game.score)],
      ["Total time", formatTime(game.totalTime + (win ? 0 : game.levelTime))],
      ["Total steps", String(game.totalSteps)],
      ["Coins gathered", String(game.coinsTotal)],
      ["Depths cleared", (win ? 5 : game.levelIndex) + " / 5"],
      ["Rank", game.grade()],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, cx - 210, 322 + i * 38, 18, "#8fb3ab", "left");
      text(ctx, v, cx + 210, 322 + i * 38, 18, "#fde68a", "right");
    });
    drawButtons(ctx, game);
  }
}
