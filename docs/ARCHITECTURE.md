# Architecture

## The shape of the system

```
  physical deck                browser                        Raspberry Pi Zero 2 W
  ------------                 -------                        ---------------------
  dealer deals  ->  manual card entry  ->  engine  ->  trainer UI
                                             |
                                             +-> /api/pager -> PI_PAGER_URL -> DRV2605L -> coin motor
                                                                    (optional, simulated when absent)

                    Camera Module 3 -> picamera2 MJPEG -> table view
                                       (optional)
```

One engine feeds everything. The UI, the scoring, and the pager all read the same shoe
state, so there is exactly one source of truth about what has left the shoe.

## Why the engine is pure

`src/lib/engine/` has no React import, no `fetch`, no filesystem access, and no clock. Every
transition takes state and returns new state:

```ts
const shoe = createShoe(6);
const next = observe(shoe, { rank: "5", suit: "H" });   // shoe is untouched
```

Three things fall out of that decision for free:

**Undo is trivial.** `undo(state)` rebuilds from the `seen` array rather than trying to
reverse an incremental counter. `shoe.ts` derives `running`, `remainingByRank`, `trueCount`,
and `penetration` from `(decks, seen)` in a single `buildState` function, so there is no
incremental drift to accumulate and undo is exact by construction. On a real table the
operator will misclick, and a trainer that cannot cleanly take a card back is unusable.

**The suite can be dense.** 211 tests run in 118ms because nothing has to be mocked. There
is no test harness, no fixture directory, and no setup file.

**The UI cannot desynchronise.** A component can never hold a stale count, because it does
not hold count state at all. It holds a `ShoeState` and reads derived fields off it.

## Module boundaries

| Module | Owns | Depends on |
| --- | --- | --- |
| `engine/cards.ts` | Ranks, suits, Hi-Lo tags, card parsing | nothing |
| `engine/hand.ts` | Ace demotion, totals, pair and blackjack detection | `cards` |
| `engine/shoe.ts` | Shoe state, running and true count, penetration | `cards` |
| `engine/strategy.ts` | Full basic-strategy tables, legality, fallbacks | `cards`, `hand`, `deviations` |
| `engine/deviations.ts` | Illustrious 18, indices, directions, precedence | `cards`, `hand` |
| `lib/trainer.ts` | Session scoring, streaks, category breakdown | `engine` |
| `lib/pager.ts` | Haptic patterns, rate limiting, transport | nothing |

The dependency graph is acyclic. `strategy.ts` imports `findDeviation` from `deviations.ts`,
so `deviations.ts` deliberately does **not** call back into `basicStrategy`. Its pair
precedence check is implemented locally as a small self-contained test instead. That keeps
the runtime module graph clean at the cost of a few duplicated lines, which is the right
trade here.

## Card parsing

Manual entry is the primary input, and on stage it has to be fast and forgiving. `parseCard`
accepts any of `A`, `as`, `AS`, `10h`, `TH`, `td`, `k`. Rank first, suit optional, case
insensitive, `T` and `10` interchangeable. Unparseable input returns `null` rather than
throwing, so the UI can show an inline error without a try/catch around every keystroke.

`remainingByRank` clamps at zero rather than going negative. A human dealing a physical deck
into a laptop will occasionally enter a card that the model believes is exhausted, and the
correct response is to keep running, not to crash mid-demo.

## Strategy tables

The tables are written as readable string charts keyed by player total and dealer upcard,
not as a cascade of if-statements. A judge can open `strategy.ts` and compare it row by row
against a printed chart. That readability is the point: strategy correctness is verifiable
by inspection or it is not verifiable at all.

Legality is applied after lookup rather than baked into the tables. The chart says what to
do when everything is allowed; `decide` then downgrades to the correct fallback when the
hand has three cards and cannot double, when splitting is unavailable, or when surrender is
off. Encoding the fallbacks into the tables directly would have quadrupled them and made
them unreadable.

Rules are 6-deck, dealer stands on soft 17, double after split allowed, late surrender
allowed. `Rules` accepts `dealerHitsSoft17` and `resplitAces` fields, but only the S17
tables ship, and that limitation is documented inline rather than silently ignored.

## Deviations and precedence

`decide` computes the basic action first and consults `findDeviation` only when a
`trueCount` is present. A deviation is applied only when the resulting action is legal in
context, so an index play that says "double" cannot fire on a three-card hand.

The subtle case is pair precedence. A hard-total index play like 16 vs 10 must not override
`8,8`, which basic strategy always splits. `findDeviation` checks whether the pair already
splits before matching any hard or soft play. Without that check the engine confidently
recommends standing on a pair of eights against a ten, which is both wrong and exactly the
kind of error that looks right in a demo.

## Pager transport

`POST /api/pager` validates the pattern against the `PATTERNS` table, then forwards to
`process.env.PI_PAGER_URL` with a 2 second `AbortController` timeout. With no endpoint
configured it returns `mode: "simulated"` and logs. It never returns 500 because hardware is
absent, since a demo that dies when a Pi drops off Wi-Fi is worse than one that never had a
Pi.

Pulses are rate limited to four per second and capped at 500ms on both the TypeScript and
the Python side. The cap is enforced twice on purpose: the client cap keeps the network
quiet, and the Pi-side cap is the one that protects the motor, because the Pi has to assume
its caller may be wrong.

## Deployment

Vercel builds and serves the Next.js app. The Pi is not reachable from Vercel's network, so
in production the pager runs simulated unless the app is being served from a laptop on the
same LAN as the Pi. This is a real constraint of the demo setup and is stated rather than
hidden: for the stage demo the app runs locally against the Pi over the room's network.
