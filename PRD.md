# Take Back the House

Point a camera at a blackjack table and it tells the casino which player is counting cards, in real time.

## Problem

Casinos lose millions a year to advantage players, and detection still comes down to surveillance staff watching tables by eye. Disciplined counters go unnoticed for hours, while ordinary players on a hot streak get wrongly accused and backed off.

## Solution

A live dashboard reconstructs the shoe from the table feed and maintains the Hi-Lo running and true count. For every seat it correlates bet sizing against that count, measures bet spread, and watches for count-aligned strategy deviations, combining them into a risk score. When a seat crosses threshold the dashboard raises an alert and a haptic pager buzzes the floor supervisor.

## Core features (V1)

- 6-deck shoe engine with Hi-Lo running count, true count, and penetration
- Per-seat risk scoring from bet/count correlation, bet spread, and strategy deviations
- Live table dashboard with sequential card dealing and an alert banner, readable from a projector
- Manual card entry so a real deck can be dealt in front of judges with no hardware
- Raspberry Pi Zero 2 W with Camera Module 3 streaming the table, plus a DRV2605L coin-motor pager for supervisor alerts

## Out of scope

- Multi-table monitoring
- Player identification, faces, or biometrics
- Historical database or reporting across sessions
- Any player-facing output or advice
- Accounts and authentication

## Success criteria

A judge holds the pager while we deal a live shoe. Within roughly ten hands, the seat that spreads their bets with the count is flagged on screen and the pager buzzes in the judge's hand, while the other three seats stay under threshold.

## Tech stack

Next.js 16 + TypeScript + Tailwind on Vercel, OpenCV.js card detection, WebSocket to a Raspberry Pi Zero 2 W running picamera2 and an Adafruit DRV2605L haptic driver. Built with AI-driven development; rules in `.cursorrules`.

---

**Repo:** https://github.com/reedgershman-cmd/take-back-the-house
**Live:** https://take-back-the-house.vercel.app
**Team:** Kai Duwin (captain), Reed Gershman
