# Miner 2049er

A browser-based tribute to Big Five Software's 1982 classic **Miner 2049er**. You are Bounty Bob, a Mountie working through an abandoned uranium mine — claim every platform section before your air supply runs out.

## Play

```
git clone https://github.com/robertorenz/miner2049er.git
```

Open `index.html` in any modern browser. No build step, no dependencies.

Pick your starting station (1–10) on the title screen — the choice is remembered between sessions.

## How to play

- **Claim** every section of every platform by walking over it — claimed sections glow amber. Claim 100% to secure the station.
- **Mutants** (radioactive green) are deadly on touch. Grab a piece of **equipment** (lantern, pickaxe, dynamite…) to stun them for a few seconds — stunned mutants turn blue and are worth **800 points** when eaten.
- **Falling** further than roughly one platform height is fatal. Walking off an edge is safe; jumping off one usually isn't.
- Your **air supply** (top bar) drains constantly. Whatever is left when you clear a station converts to bonus points.
- **Elevators** ride between levels on their own — time your step onto them, and don't ride one into the pit.
- **Chutes** are polished slides: step on and you're going to the bottom, like it or not.
- **Transporter booths** (glowing frames) beam you between booths of the same color — stand inside and press ↑.
- **Cannons** launch you to platforms no ladder reaches: press ↑ to climb in, ← → to roll along the rail, Space to fire. Steer in mid-air. Cannon landings are always safe — the flight is up to you.

### Controls

| Key | Action |
|---|---|
| ← → / A D | Move (and steer cannon flights) |
| ↑ / W | Climb ladders, board transporters & cannons |
| ↓ / S | Climb down |
| Space | Jump / fire cannon |
| P | Pause |
| M | Mute |

## Stations

1. **Central Shaft** — learn the ropes: 7 platforms, 2 mutants.
2. **The Crosscut** — a split mine with a floor pit you must jump; 3 mutants.
3. **The Lift Works** — an elevator shaft guards the upper gantry; 4 mutants.
4. **The Chutes** — four slides, one-way traffic; 3 mutants.
5. **Transporter Bay** — island platforms reachable only by teleporter; 3 mutants.
6. **Slurry Run** — chutes over a floor pit; 4 mutants.
7. **The Gantry** — a full-height elevator plus a transporter shortcut; 4 mutants.
8. **Shaft & Chute** — three floor islands, slides, and a corner-to-corner teleport; 4 mutants.
9. **The Gauntlet** — 14 platforms, 5 mutants, no gimmicks, no mercy.
10. **The Cannon** — two cannons on rails are the only way up; 4 mutants.

After station 10 the mine loops with faster mutants and a tighter air supply.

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
