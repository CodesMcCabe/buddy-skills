---
name: buddy-card
description: Load the current user's /buddy companion data (name, personality, rarity, species, stats, traits, ASCII art frames) so it's available for further use. Use when the user wants to see, use, or build on their buddy info.
tools: Bash, Read
---

# Buddy Card

Load the current user's `/buddy` companion as structured data, including rendered ASCII art.

## Step 1: Load buddy data

Run this first — it outputs the full buddy card as JSON including art frames:

```bash
node ${CLAUDE_SKILL_DIR}/buddy-card.js
```

This gives you all buddy fields: name, personality, rarity, species, eye, hat, shiny, all 5 stats (DEBUGGING, PATIENCE, CHAOS, WISDOM, SNARK), hatch date, and **3 rendered ASCII art animation frames** with eyes and hat already applied.

### Output shape

```json
{
  "name": "Pickle",
  "personality": "...",
  "rarity": "uncommon",
  "rarityStars": "★★",
  "species": "octopus",
  "eye": "@",
  "hat": "wizard",
  "shiny": false,
  "stats": { "DEBUGGING": 52, "PATIENCE": 28, "CHAOS": 10, "WISDOM": 35, "SNARK": 78 },
  "art": {
    "frames": [
      ["    /^\\     ", "   .----.   ", "  ( @  @ )  ", "  (______)  ", "  /\\/\\/\\/\\  "],
      ["            ", "   .----.   ", "  ( @  @ )  ", "  (______)  ", "  \\/\\/\\/\\/  "],
      ["     o      ", "   .----.   ", "  ( @  @ )  ", "  (______)  ", "  /\\/\\/\\/\\  "]
    ],
    "frameCount": 3
  }
}
```

### Rendering a frame

To display the buddy, join any frame's lines with newlines:

```
art.frames[0].join("\n")
```

Frame 0 is the default pose. Frames 1–2 are animation variants (e.g. tentacle wiggle, blinking, breathing).

## Step 2: Use it

Once you have the buddy data, ask the user what they'd like to do with it. Some possibilities:

- Display it as a rendered ASCII card in the terminal
- Compare buddies between users
- Build something around the stats or traits
- Export to another format
- Animate between the 3 frames

If no companion exists, the script exits with an error — tell the user to run `/buddy` in Claude Code first.

## Art details

- **18 species**: duck, goose, blob, cat, dragon, octopus, owl, penguin, turtle, snail, ghost, axolotl, capybara, cactus, robot, rabbit, mushroom, chonk
- **6 eye styles**: `·` `✦` `×` `◉` `@` `°`
- **8 hats**: none, crown (`\^^^/`), tophat (`[___]`), propeller (`-+-`), halo (`(   )`), wizard (`/^\`), beanie (`(___)`), tinyduck (`,>`)
- Hats replace the first line of the art when the buddy's rarity is uncommon or higher
- The art data and rendering logic are extracted from the Claude Code CLI source

## Notes

- The seed salt (`friend-2026-401`) is version-specific and may change in future Claude Code releases.
- Art sprites are extracted from Claude Code v2.1.92 and may change in future versions.
