# PRD: Take Back the House

**One-line pitch:** Real-time advantage-play detection for casino operators - a camera watches the blackjack table, tracks the count, and flags card counters before the house loses money.

## Problem

Casinos lose an estimated hundreds of millions annually to advantage play. Detection today depends on surveillance staff manually watching tables and eyeballing bet patterns, which misses disciplined counters and produces false accusations of ordinary players.

## Solution

A camera node over the table feeds a live dashboard that reconstructs the shoe, maintains the true count, and correlates each seat's bet sizing and playing decisions against that count. Seats whose behavior tracks the count get a rising risk score. When a seat crosses threshold, the dashboard alerts and a haptic pager buzzes the floor supervisor.

## Core loop

Camera captures table -> cards recognized -> running and true count updated -> per-seat bet-to-count correlation and basic-strategy deviation computed -> composite risk score -> visual alert plus haptic page above threshold.

## In scope tonight

- 6-deck shoe engine with Hi-Lo running and true count
- Per-seat risk scoring from bet-to-count correlation and strategy deviation
- Projector-readable live dashboard with table diagram and alert banner
- Simulation mode (works with no hardware) and manual entry mode
- Raspberry Pi Zero 2 W + Camera Module 3 node streaming video; DRV2605L coin-motor pager for alerts

## Out of scope

Multi-table monitoring, player identification or biometrics, historical database, any player-facing output.

## Stack

Next.js, TypeScript, Tailwind, OpenCV.js for card detection, WebSocket to a Raspberry Pi Zero 2 W running picamera2 and an Adafruit DRV2605L haptic driver. Deployed on Vercel.

## How we used AI

Built end to end in Cursor. Project constraints encoded in `.cursorrules`; agent-driven development for the shoe engine, risk scoring, CV pipeline, and Pi service.

## Success criteria

By 9:15, a judge holding the pager watches us deal a live shoe, and when a seat spreads their bets with the count the dashboard flags them and the pager buzzes.

## Team

Kai Duwin (captain), Reed Gershman
