# Haptic signal protocol

The pager is a handheld alert device held openly by an instructor or observer during
training. It is not concealed and not worn by a player at a live table. That scope is a
hard constraint, not a style preference: using a concealed device to aid card counting is a
felony in Nevada under NRS 465.075 and is illegal in most gaming jurisdictions.

## Vocabulary

Five patterns, chosen so that a hand holding the device can distinguish them without
looking. Effect IDs are from DRV2605L library 1 (ERM, closed loop).

| Pattern | Effects | Gap | Feels like | Fires when |
| --- | --- | --- | --- | --- |
| `correct` | 1 | none | single soft click | the learner called the right play |
| `incorrect` | 27, 27 | 120ms | double sharp buzz | the learner deviated from correct play |
| `deviation` | 82, 82, 82 | 90ms | triple ramp | the count overrules basic strategy on this hand |
| `hot-shoe` | 47 | none | one long pulse | the true count crosses +3 |
| `shuffle` | 70 | none | descending ramp | the shoe reaches the cut card |

The three patterns a learner feels most often (`correct`, `incorrect`, `deviation`) differ
in **count** rather than in intensity: one, two, three. Counting pulses through a palm is
far more reliable than judging amplitude, which is why the vocabulary is built that way
rather than around strong and weak buzzes.

`deviation` is the one worth feeling. It marks the teaching moment where a memorised chart
is now wrong, which is the whole reason the count matters.

## Message envelope

`POST /api/pager` on the web app, and `POST /pulse` on the Pi, both accept:

```json
{ "pattern": "deviation", "note": "16 vs 10 at TC +2", "ts": 1754519400000 }
```

`pattern` is required and must be one of the five names above. `note` is optional and is
used only for logging. `ts` is a client timestamp and is advisory.

Responses report which mode actually ran:

```json
{ "status": { "connected": true, "mode": "hardware", "lastPattern": "deviation",
              "lastAt": 1754519400000, "endpoint": "http://raspberrypi.local:8080/pulse" } }
```

`mode` is `"hardware"` only when a Pi actually answered. An unreachable, timed-out, or
absent Pi reports `"simulated"`. The API never claims hardware it does not have.

## Transport

The web app posts to `/api/pager`, which forwards to `process.env.PI_PAGER_URL` over plain
HTTP on the local network, with a 2 second `AbortController` timeout.

HTTP rather than a WebSocket, deliberately. A pulse is a fire-and-forget event a few times
per minute, not a stream. A WebSocket would add a connection lifecycle, a reconnect path,
and a new class of demo failure in exchange for latency we do not need. If the pattern rate
ever rises to continuous feedback, this is the piece to revisit.

**Latency budget**, browser event to motor: target under 150ms. Roughly 5ms in the route
handler, 10 to 40ms on a decent LAN, and under 20ms on the Pi from request to I2C write.
The dominant term is Wi-Fi, so the Pi belongs on the same access point as the laptop.

## Safety

Two independent limits, enforced on both sides:

- **Rate limit:** at most 4 pulses per second. Excess calls return `throttled: true` rather
  than queueing, so a runaway UI cannot build a backlog that keeps buzzing after the event.
- **Duration cap:** 500ms per pattern. Effects are fired until the budget is spent, then the
  driver is explicitly stopped.

The Pi enforces both even though the client already does. The Pi has to assume its caller
may be wrong, and a coin ERM motor driven continuously gets hot enough to be unpleasant
against skin.

## Degradation

Every layer falls back rather than failing:

| Missing | Behaviour |
| --- | --- |
| `PI_PAGER_URL` unset | client logs the pattern, reports `simulated` |
| Pi unreachable or slow | 2s timeout, reports `simulated`, no exception |
| CircuitPython libs absent | `pager.py` uses `SimulatedDriver`, prints each pattern |
| No I2C bus or no device | same, with the reason printed once at startup |

The web app never returns a 500 because a Pi is absent. In production on Vercel the Pi is
not routable, so the pager runs simulated unless the app is served from a laptop on the same
network as the Pi.
