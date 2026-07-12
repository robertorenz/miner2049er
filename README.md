# Miner 2049er

A browser-based tribute to Big Five Software's 1982 classic **Miner 2049er**. You are Bounty Bob, a Mountie working through an abandoned uranium mine — claim every platform section before your air supply runs out.

## Play

Open `index.html` in any modern browser. No build step, no dependencies.

## How to play

- **Claim** every section of every platform by walking over it — claimed sections glow amber. Claim 100% to secure the station.
- **Mutants** (radioactive green) are deadly on touch. Grab a piece of **equipment** (lantern, pickaxe, dynamite…) to stun them for a few seconds — stunned mutants turn blue and are worth **800 points** when eaten.
- **Falling** further than roughly one platform height is fatal. Walking off an edge is safe; jumping off one usually isn't.
- Your **air supply** (top bar) drains constantly. Whatever is left when you clear a station converts to bonus points.
- Station 3 has an **elevator** — the only way up to the central gantry. Time your jump onto it, and don't ride it into the pit.

### Controls

| Key | Action |
|---|---|
| ← → / A D | Move |
| ↑ ↓ / W S | Climb ladders |
| Space | Jump |
| P | Pause |
| M | Mute |

## Stations

1. **Central Shaft** — learn the ropes: 7 platforms, 2 mutants.
2. **The Crosscut** — a split mine with a floor pit you must jump; 3 mutants.
3. **The Lift Works** — an elevator shaft guards the upper gantry; 4 mutants.

After station 3 the mine loops with faster mutants and a tighter air supply.

## Scoring

| Event | Points |
|---|---|
| Claim a platform section | 25 |
| Equipment pickup | 100–500 |
| Eating a stunned mutant | 800 |
| Air supply bonus | 10 × seconds remaining |
| Extra life | every 10,000 points |

High score is saved locally in your browser.

## Tech

Single `index.html` + `game.js` — vanilla JavaScript, HTML5 canvas at a fixed 60 Hz timestep, pixel-art sprites defined as character maps, WebAudio synthesized sound effects. No frameworks, no assets, no network.
