# Take Back the House

**One camera over a blackjack table, one engine that understands the game: it teaches players the correct play.**

## Problem

Blackjack is the only casino game with a mathematically correct answer for every hand, yet almost nobody plays it correctly, and the few who master counting cost casinos millions. Today, learners drill with paper charts and flashcards, while casinos rely on surveillance staff watching tables by eye, missing disciplined counters and wrongly backing off ordinary players on a hot streak.

## Solution

A single engine reconstructs the shoe from the table, maintains the Hi-Lo running and true count, and evaluates every hand against basic strategy. Trainer mode turns that into live coaching for a learner: the correct action, the current count, and a running accuracy score.

## Core Features (V1)

- **6-deck shoe engine:** Hi-Lo running count, true count, penetration, and full basic-strategy evaluation
- **Trainer mode:** Correct play and count shown live to a learner, with session accuracy scoring
- **Manual card entry:** Deal a real physical deck into the system with no hardware required
- **Hardware integration:** Raspberry Pi Zero 2 W with Camera Module 3 streaming the table, plus a DRV2605L coin-motor pager for supervisor alerts
- **Metric tracker**

## Out of Scope

- Multi-table monitoring and cross-session history
- Player identification, faces, or biometrics
- Any concealed, wearable, or player-worn output device
- Accounts, authentication, and payments

## Success Criteria

On stage, a judge holds the pager while we deal a real deck into the system. Trainer mode calls the correct play on each hand as it is dealt. Then, within roughly ten hands of a counter spreading their bets with the count, that seat is flagged on screen and the pager buzzes in the judge's hand, while the other seats stay under threshold.

## Tech Stack

Next.js 16 + TypeScript + Tailwind on Vercel, OpenCV.js card detection, WebSocket to a Raspberry Pi Zero 2 W running picamera2 and an Adafruit DRV2605L haptic driver. Built with AI-driven development; rules in `.cursorrules`.

---

**Repo:** https://github.com/reedgershman-cmd/take-back-the-house  
**Live:** https://take-back-the-house.vercel.app  
**Team:** Kai Duwin (captain), Reed Gershman
