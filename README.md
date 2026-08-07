# Take Back the House

One camera over a blackjack table, one engine that understands the game.

Blackjack is the only game on the casino floor with a mathematically correct answer for every hand. Almost nobody plays it correctly. Learners drill with laminated charts and flashcards that cannot tell them when they are wrong, cannot track the shoe, and cannot teach the one thing that actually moves the edge: what to do when the count says the chart is wrong.

Take Back the House reconstructs the shoe from the table, maintains the Hi-Lo running and true count, and evaluates every hand against a complete 6-deck basic-strategy table plus the Illustrious 18 count deviations. Trainer mode turns that into live coaching: the correct action, the reason behind it, the current count, and a running accuracy score.

**Live:** https://take-back-the-house.vercel.app
**Repo:** https://github.com/reedgershman-cmd/take-back-the-house

## What it does

Deal a real physical deck into the app. Type `10h`, `as`, `k`, or tap the rank grid. The engine tracks every card that leaves the shoe and tells you:

- **The correct play**, from a full 6-deck / S17 / DAS / late-surrender table. Not a condensed heuristic. Every cell of hard 5-21, soft A2-A10, and all ten pair rows.
- **Why**, in one sentence. "Hard 16 against a 10: hit." Or when the count overrules the chart: "Basic says hit, but 16 vs 10 stands at true count 0 or higher."
- **The count**, running and true, with penetration and decks remaining.
- **Your accuracy**, scored per hand and broken down by hard totals, soft totals, pairs, and deviations, so a learner can see that they have basic strategy cold but keep missing index plays.

Guess first, then reveal. That is the loop that actually builds recall, and it is why the app scores you instead of just showing you the answer.

## Why the deviations matter

Anyone can memorise a basic-strategy chart. The gap between a recreational player and someone with an actual edge is the Illustrious 18: the eighteen hands where the correct play flips based on the true count, and which are worth the large majority of the EV gain from counting.

The engine ships all eighteen with correct indices and directions, including the five negative-index plays where the deviation fires when the count drops *below* the index rather than above it. `findDeviation` also checks pair precedence, so a hard-total index play can never wrongly override a pair that basic strategy would split. That distinction is where most naive implementations quietly produce wrong answers.

## Hardware

A Raspberry Pi Zero 2 W with a Camera Module 3 streams the table, and an Adafruit DRV2605L drives a coin motor as a handheld pager for teaching moments: a soft click for a correct call, a double buzz for a miss, a triple ramp when a count deviation comes up, a long pulse when the shoe goes hot.

**The hardware is optional.** With no Pi attached the app runs fully in simulated mode: the pager endpoint reports `mode: "simulated"`, logs the pattern, and never throws. The Python in `pi/` falls back to a simulated driver on import failure, so `pager.py` and `camera_stream.py` both run on a laptop with no I2C bus and no camera. Wiring, I2C setup, and the pattern table are in [`pi/README.md`](pi/README.md) and [`docs/SIGNAL_PROTOCOL.md`](docs/SIGNAL_PROTOCOL.md).

## Architecture

The engine is pure TypeScript with no React, no I/O, and no framework coupling, which is what makes it testable to the density it is. State transitions are pure functions returning new state, so undo is free and the UI never desynchronises from the shoe.

```
src/lib/engine/
  cards.ts        ranks, suits, Hi-Lo tags, permissive card parsing
  hand.ts         ace demotion, soft/hard totals, pair and blackjack detection
  shoe.ts         6-deck shoe state, running count, true count, penetration
  strategy.ts     full 6-deck S17/DAS/late-surrender tables as readable charts
  deviations.ts   Illustrious 18 with indices, directions, and pair precedence
src/lib/trainer.ts    session scoring, streaks, per-category breakdown
src/lib/pager.ts      haptic client, rate limited, simulated when no Pi
src/app/api/pager     pager dispatch, never 500s on absent hardware
pi/                   DRV2605L driver and picamera2 streamer, both with fallbacks
```

Full detail in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Tests

```bash
npm test
```

211 tests across the engine. They are written to catch real bugs, not to inflate a count:

- Hi-Lo tags sum to zero across a full deck, and a 6-deck shoe observed end to end returns to running count 0 at penetration 1.0
- Ace demotion edge cases: `A,A,9` is soft 21, `A,A,A,8` is soft 21, `A,10,10` is hard 21 and not busted
- Blackjack is true only at exactly two cards
- `observe` is verified pure, and `undo` restores the prior state exactly
- 25+ basic-strategy cells spot-checked against a published 6-deck S17 chart
- Every no-double, no-split, and no-surrender fallback path
- Each of the 18 deviations fires at its index and **not** one point short of it, with direction verified on all five negative-index plays

Building the strategy tables surfaced a genuine correctness bug worth noting: an AI-summarised source claimed `4,4` splits against a dealer 4 with DAS, and that `2,2` and `3,3` only lose the vs-2 column without DAS. Checking against the authoritative chart showed `4,4` splits only against 5 and 6, and `2,2`/`3,3` lose both the vs-2 and vs-3 columns. Both corrected cells are now asserted explicitly as regression tests.

## Running it

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # engine test suite
npm run build        # production build
```

Optional, to drive real hardware:

```bash
export PI_PAGER_URL=http://raspberrypi.local:8080/pulse
```

## Scope

In scope for V1: the shoe engine, trainer mode, manual card entry, and the Pi pager.

Explicitly out of scope: player identification, faces, or biometrics; accounts and payments; and any concealed or player-worn output device. The pager is a handheld, openly held alert device. Using a concealed device to aid card counting is a felony in Nevada under NRS 465.075 and is illegal in most gaming jurisdictions, so the hardware in this project is deliberately built as an open training aid and nothing else.

## Stack

Next.js 16, React 19, TypeScript strict mode, Tailwind v4, deployed on Vercel. Vitest for the engine suite. Python 3.11 on the Pi with `adafruit-circuitpython-drv2605` and `picamera2`.

Built with AI-driven development. Repository conventions in [`.cursorrules`](.cursorrules).

## Team

Kai Duwin (captain), Reed Gershman
