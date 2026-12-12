// The five depths of the Emberfall Labyrinth. Each level is a fresh seeded maze;
// later depths are larger, darker, and patrolled by faster sentries.

export const LEVELS = [
  {
    name: "I · The Drowned Gate",
    cols: 21, rows: 15, sentries: 1, sentrySpeed: 1.55,
    coins: 14, oil: 3, traps: 3, braid: 0.10, lanternSeconds: 150,
    hint: "Find the Ember Key. The portal only opens for its bearer.",
    palette: { wall: "#1a4742", wallTop: "#2f7268", floor: "#123138", floorAlt: "#173d44", accent: "#5eead4" },
  },
  {
    name: "II · Hall of Echoes",
    cols: 23, rows: 15, sentries: 2, sentrySpeed: 1.75,
    coins: 18, oil: 3, traps: 5, braid: 0.12, lanternSeconds: 165,
    hint: "Sentries hear a sprint. Walk soft, or run and pay for it.",
    palette: { wall: "#213c59", wallTop: "#3a6c99", floor: "#12283e", floorAlt: "#17334f", accent: "#7dd3fc" },
  },
  {
    name: "III · The Violet Deep",
    cols: 25, rows: 17, sentries: 2, sentrySpeed: 1.95,
    coins: 22, oil: 4, traps: 7, braid: 0.13, lanternSeconds: 180,
    hint: "Rune traps bite. Oil flasks keep your lantern — and your map — alive.",
    palette: { wall: "#3a2457", wallTop: "#63408f", floor: "#241640", floorAlt: "#2d1b4f", accent: "#c4b5fd" },
  },
  {
    name: "IV · Emberworks",
    cols: 27, rows: 17, sentries: 3, sentrySpeed: 2.15,
    coins: 26, oil: 4, traps: 9, braid: 0.15, lanternSeconds: 195,
    hint: "Three wardens, one key. Loops are mercy: use them to shake a chase.",
    palette: { wall: "#52291b", wallTop: "#86482a", floor: "#33190d", floorAlt: "#3f2012", accent: "#fdba74" },
  },
  {
    name: "V · Heart of the Labyrinth",
    cols: 29, rows: 19, sentries: 4, sentrySpeed: 2.35,
    coins: 32, oil: 5, traps: 12, braid: 0.16, lanternSeconds: 220,
    hint: "The last portal. Carry the key home, lantern-bearer.",
    palette: { wall: "#153a38", wallTop: "#22635c", floor: "#0e2a2c", floorAlt: "#123638", accent: "#fbbf24" },
  },
];

export const SCORE = {
  coin: 50,
  key: 300,
  oil: 25,
  levelClear: 1000,
  heartBonus: 250,
  timeBonusPerSecond: 4,
  trapPenalty: 75,
  sentryHitPenalty: 150,
};
