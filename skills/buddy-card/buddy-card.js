#!/usr/bin/env node

/**
 * buddy-card.mjs
 *
 * Reads ~/.claude.json and computes the full /buddy companion card
 * (rarity, species, eye, hat, shiny, stats) using the same deterministic
 * PRNG that Claude Code uses internally.
 *
 * Also includes the ASCII art sprites and hat overlays extracted from
 * the Claude Code CLI source, so consumers can render the buddy visually.
 *
 * Usage:
 *   node buddy-card.mjs                  # reads ~/.claude.json
 *   node buddy-card.mjs /path/to/.claude.json
 */

import { readFile } from "fs/promises"
import { join } from "path"
import { homedir } from "os"

// ── Constants (extracted from Claude Code cli.js) ──────────────────────

const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"]

const RARITY_WEIGHTS = { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 }

const RARITY_BASE_STATS = { common: 5, uncommon: 15, rare: 25, epic: 35, legendary: 50 }

const RARITY_STARS = {
  common: "\u2605",
  uncommon: "\u2605\u2605",
  rare: "\u2605\u2605\u2605",
  epic: "\u2605\u2605\u2605\u2605",
  legendary: "\u2605\u2605\u2605\u2605\u2605",
}

const SPECIES = [
  "duck", "goose", "blob", "cat", "dragon", "octopus",
  "owl", "penguin", "turtle", "snail", "ghost", "axolotl",
  "capybara", "cactus", "robot", "rabbit", "mushroom", "chonk",
]

const EYES = ["·", "\u2726", "\u00d7", "\u25c9", "@", "\u00b0"]

const HATS = [
  "none", "crown", "tophat", "propeller",
  "halo", "wizard", "beanie", "tinyduck",
]

const STATS = ["DEBUGGING", "PATIENCE", "CHAOS", "WISDOM", "SNARK"]

const SEED_SALT = "friend-2026-401"

// ── ASCII Art Sprites (extracted from Claude Code cli.js) ─────────────
// Each species has 3 animation frames. Each frame is 5 lines.
// {E} is replaced with the buddy's eye character at render time.
// If the first line of a frame is blank and the buddy has a hat, the hat
// replaces that first line.

const SPECIES_ART = {
  duck: [
    ["            ", "    __      ", "  <({E} )___  ", "   (  ._>   ", "    `--´    "],
    ["            ", "    __      ", "  <({E} )___  ", "   (  ._>   ", "    `--´~   "],
    ["            ", "    __      ", "  <({E} )___  ", "   (  .__>  ", "    `--´    "],
  ],
  goose: [
    ["            ", "     ({E}>    ", "     ||     ", "   _(__)_   ", "    ^^^^    "],
    ["            ", "    ({E}>     ", "     ||     ", "   _(__)_   ", "    ^^^^    "],
    ["            ", "     ({E}>>   ", "     ||     ", "   _(__)_   ", "    ^^^^    "],
  ],
  blob: [
    ["            ", "   .----.   ", "  ( {E}  {E} )  ", "  (      )  ", "   `----´   "],
    ["            ", "  .------.  ", " (  {E}  {E}  ) ", " (        ) ", "  `------´  "],
    ["            ", "    .--.    ", "   ({E}  {E})   ", "   (    )   ", "    `--´    "],
  ],
  cat: [
    ["            ", "   /\\_/\\    ", "  ( {E}   {E})  ", "  (  ω  )   ", "  (\")_(\")   "],
    ["            ", "   /\\_/\\    ", "  ( {E}   {E})  ", "  (  ω  )   ", "  (\")_(\")~  "],
    ["            ", "   /\\-/\\    ", "  ( {E}   {E})  ", "  (  ω  )   ", "  (\")_(\")   "],
  ],
  dragon: [
    ["            ", "  /^\\  /^\\  ", " <  {E}  {E}  > ", " (   ~~   ) ", "  `-vvvv-´  "],
    ["            ", "  /^\\  /^\\  ", " <  {E}  {E}  > ", " (        ) ", "  `-vvvv-´  "],
    ["   ~    ~   ", "  /^\\  /^\\  ", " <  {E}  {E}  > ", " (   ~~   ) ", "  `-vvvv-´  "],
  ],
  octopus: [
    ["            ", "   .----.   ", "  ( {E}  {E} )  ", "  (______)  ", "  /\\/\\/\\/\\  "],
    ["            ", "   .----.   ", "  ( {E}  {E} )  ", "  (______)  ", "  \\/\\/\\/\\/  "],
    ["     o      ", "   .----.   ", "  ( {E}  {E} )  ", "  (______)  ", "  /\\/\\/\\/\\  "],
  ],
  owl: [
    ["            ", "   /\\  /\\   ", "  (({E})({E}))  ", "  (  ><  )  ", "   `----´   "],
    ["            ", "   /\\  /\\   ", "  (({E})({E}))  ", "  (  ><  )  ", "   .----.   "],
    ["            ", "   /\\  /\\   ", "  (({E})(-))  ", "  (  ><  )  ", "   `----´   "],
  ],
  penguin: [
    ["            ", "  .---.     ", "  ({E}>{E})     ", " /(   )\\    ", "  `---´     "],
    ["            ", "  .---.     ", "  ({E}>{E})     ", " |(   )|    ", "  `---´     "],
    ["  .---.     ", "  ({E}>{E})     ", " /(   )\\    ", "  `---´     ", "   ~ ~      "],
  ],
  turtle: [
    ["            ", "   _,--._   ", "  ( {E}  {E} )  ", " /[______]\\ ", "  ``    ``  "],
    ["            ", "   _,--._   ", "  ( {E}  {E} )  ", " /[______]\\ ", "   ``  ``   "],
    ["            ", "   _,--._   ", "  ( {E}  {E} )  ", " /[======]\\ ", "  ``    ``  "],
  ],
  snail: [
    ["            ", " {E}    .--.  ", "  \\  ( @ )  ", "   \\_`--´   ", "  ~~~~~~~   "],
    ["            ", "  {E}   .--.  ", "  |  ( @ )  ", "   \\_`--´   ", "  ~~~~~~~   "],
    ["            ", " {E}    .--.  ", "  \\  ( @  ) ", "   \\_`--´   ", "   ~~~~~~   "],
  ],
  ghost: [
    ["            ", "   .----.   ", "  / {E}  {E} \\  ", "  |      |  ", "  ~`~``~`~  "],
    ["            ", "   .----.   ", "  / {E}  {E} \\  ", "  |      |  ", "  `~`~~`~`  "],
    ["    ~  ~    ", "   .----.   ", "  / {E}  {E} \\  ", "  |      |  ", "  ~~`~~`~~  "],
  ],
  axolotl: [
    ["            ", "}~(______)~{", "}~({E} .. {E})~{", "  ( .--. )  ", "  (_/  \\_)  "],
    ["            ", "~}(______){~", "~}({E} .. {E}){~", "  ( .--. )  ", "  (_/  \\_)  "],
    ["            ", "}~(______)~{", "}~({E} .. {E})~{", "  (  --  )  ", "  ~_/  \\_~  "],
  ],
  capybara: [
    ["            ", "  n______n  ", " ( {E}    {E} ) ", " (   oo   ) ", "  `------´  "],
    ["            ", "  n______n  ", " ( {E}    {E} ) ", " (   Oo   ) ", "  `------´  "],
    ["    ~  ~    ", "  u______n  ", " ( {E}    {E} ) ", " (   oo   ) ", "  `------´  "],
  ],
  cactus: [
    ["            ", " n  ____  n ", " | |{E}  {E}| | ", " |_|    |_| ", "   |    |   "],
    ["            ", "    ____    ", " n |{E}  {E}| n ", " |_|    |_| ", "   |    |   "],
    [" n        n ", " |  ____  | ", " | |{E}  {E}| | ", " |_|    |_| ", "   |    |   "],
  ],
  robot: [
    ["            ", "   .[||].   ", "  [ {E}  {E} ]  ", "  [ ==== ]  ", "  `------´  "],
    ["            ", "   .[||].   ", "  [ {E}  {E} ]  ", "  [ -==- ]  ", "  `------´  "],
    ["     *      ", "   .[||].   ", "  [ {E}  {E} ]  ", "  [ ==== ]  ", "  `------´  "],
  ],
  rabbit: [
    ["            ", "   (\\__/)   ", "  ( {E}  {E} )  ", " =(  ..  )= ", "  (\")__(\")  "],
    ["            ", "   (|__/)   ", "  ( {E}  {E} )  ", " =(  ..  )= ", "  (\")__(\")  "],
    ["            ", "   (\\__/)   ", "  ( {E}  {E} )  ", " =( .  . )= ", "  (\")__(\")  "],
  ],
  mushroom: [
    ["            ", " .-o-OO-o-. ", "(__________)", "   |{E}  {E}|   ", "   |____|   "],
    ["            ", " .-O-oo-O-. ", "(__________)", "   |{E}  {E}|   ", "   |____|   "],
    ["   . o  .   ", " .-o-OO-o-. ", "(__________)", "   |{E}  {E}|   ", "   |____|   "],
  ],
  chonk: [
    ["            ", "  /\\    /\\  ", " ( {E}    {E} ) ", " (   ..   ) ", "  `------´  "],
    ["            ", "  /\\    /|  ", " ( {E}    {E} ) ", " (   ..   ) ", "  `------´  "],
    ["            ", "  /\\    /\\  ", " ( {E}    {E} ) ", " (   ..   ) ", "  `------´~ "],
  ],
}

// ── Hat Art (replaces first blank line of a frame) ────────────────────

const HAT_ART = {
  none: "",
  crown: "   \\^^^/    ",
  tophat: "   [___]    ",
  propeller: "    -+-     ",
  halo: "   (   )    ",
  wizard: "    /^\\     ",
  beanie: "   (___)    ",
  tinyduck: "    ,>      ",
}

// ── Render a single frame ─────────────────────────────────────────────
// Replicates the Jl8() function from Claude Code cli.js:
//   1. Pick frame by index (mod frame count)
//   2. Replace {E} with the buddy's eye character
//   3. If hat !== "none" and first line is blank, replace with hat art
//   4. If first line is blank and ALL frames have blank first lines, drop it

function renderFrame(species, eye, hat, frameIndex = 0) {
  const frames = SPECIES_ART[species]
  if (!frames) return []
  const frame = frames[frameIndex % frames.length]
  const lines = [...frame.map((line) => line.replaceAll("{E}", eye))]

  // Apply hat to blank first line
  if (hat !== "none" && !lines[0].trim()) {
    lines[0] = HAT_ART[hat] || lines[0]
  }

  // Drop blank first line if every frame starts blank (and no hat was applied)
  if (!lines[0].trim() && frames.every((f) => !f[0].trim())) {
    lines.shift()
  }

  return lines
}

// ── PRNG & Hashing (exact match to Claude Code source) ────────────────

function fnv1a(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed) {
  let s = seed >>> 0
  return function () {
    s |= 0
    s = (s + 1831565813) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)]
}

// ── Bone generation ───────────────────────────────────────────────────

function rollRarity(rng) {
  const total = Object.values(RARITY_WEIGHTS).reduce((a, b) => a + b, 0)
  let roll = rng() * total
  for (const r of RARITIES) {
    if ((roll -= RARITY_WEIGHTS[r]) < 0) return r
  }
  return "common"
}

function rollStats(rng, rarity) {
  const base = RARITY_BASE_STATS[rarity]
  const strong = pick(rng, STATS)
  let weak = pick(rng, STATS)
  while (weak === strong) weak = pick(rng, STATS)

  const result = {}
  for (const stat of STATS) {
    if (stat === strong) {
      result[stat] = Math.min(100, base + 50 + Math.floor(rng() * 30))
    } else if (stat === weak) {
      result[stat] = Math.max(1, base - 10 + Math.floor(rng() * 15))
    } else {
      result[stat] = base + Math.floor(rng() * 40)
    }
  }
  return result
}

function generateBones(accountId) {
  const rng = mulberry32(fnv1a(accountId + SEED_SALT))

  const rarity = rollRarity(rng)
  const species = pick(rng, SPECIES)
  const eye = pick(rng, EYES)
  const hat = rarity === "common" ? "none" : pick(rng, HATS)
  const shiny = rng() < 0.01
  const stats = rollStats(rng, rarity)
  const inspirationSeed = Math.floor(rng() * 1e9)

  return { rarity, species, eye, hat, shiny, stats, inspirationSeed }
}

// ── Main ──────────────────────────────────────────────────────────────

async function main() {
  const configPath = process.argv[2] || join(homedir(), ".claude.json")

  let config
  try {
    config = JSON.parse(await readFile(configPath, "utf-8"))
  } catch (err) {
    console.error(`Failed to read ${configPath}: ${err.message}`)
    process.exit(1)
  }

  const companion = config.companion
  if (!companion) {
    console.error("No companion found — run /buddy in Claude Code first to hatch one.")
    process.exit(1)
  }

  const accountId =
    config.oauthAccount?.accountUuid ?? config.userID ?? "anon"

  const bones = generateBones(accountId)

  // Render all 3 animation frames with eye + hat applied
  const frames = [0, 1, 2].map((i) =>
    renderFrame(bones.species, bones.eye, bones.hat, i)
  )

  const card = {
    name: companion.name,
    personality: companion.personality,
    hatchedAt: companion.hatchedAt,
    hatchedDate: new Date(companion.hatchedAt).toISOString(),
    rarity: bones.rarity,
    rarityStars: RARITY_STARS[bones.rarity],
    species: bones.species,
    eye: bones.eye,
    hat: bones.hat,
    shiny: bones.shiny,
    stats: bones.stats,
    inspirationSeed: bones.inspirationSeed,
    accountId,
    art: {
      frames,
      frameCount: frames.length,
    },
  }

  console.log(JSON.stringify(card, null, 2))
}

main()
