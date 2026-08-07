"""Haptic pager server for the Raspberry Pi Zero 2 W.

Drives an Adafruit DRV2605L over I2C to fire named patterns on a coin ERM motor.
Exposes POST /pulse so the web app can page an instructor.

Hardware is optional. If the CircuitPython libraries or the I2C bus are missing,
this falls back to a SimulatedDriver that prints each pattern, so the file runs
unchanged on a laptop. It never reports hardware when running simulated.

    python3 pager.py --host 0.0.0.0 --port 8080
"""

from __future__ import annotations

import argparse
import json
import time
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Protocol

# Maximum pulses per second. A coin motor driven continuously gets hot.
MAX_PULSES_PER_SECOND = 4
MIN_INTERVAL_S = 1.0 / MAX_PULSES_PER_SECOND

# Hard cap on any single pattern. Enforced here as well as in the web client,
# because the Pi has to assume its caller may be wrong.
MAX_PATTERN_MS = 500


@dataclass(frozen=True)
class Pattern:
    """A named haptic pattern: DRV2605L library 1 effect IDs fired in order."""

    effects: tuple[int, ...]
    gap_ms: int
    label: str
    description: str


# Kept in sync with docs/SIGNAL_PROTOCOL.md and src/lib/pager.ts.
PATTERNS: dict[str, Pattern] = {
    "correct": Pattern((1,), 0, "Correct", "Single soft click."),
    "incorrect": Pattern((27, 27), 120, "Incorrect", "Double sharp buzz."),
    "deviation": Pattern((82, 82, 82), 90, "Count deviation", "Triple ramp."),
    "hot-shoe": Pattern((47,), 0, "Hot shoe", "Long pulse, true count above +3."),
    "shuffle": Pattern((70,), 0, "Shuffle", "Descending ramp, cut card reached."),
}


class Driver(Protocol):
    """Minimal surface shared by the real and simulated haptic drivers."""

    mode: str

    def fire(self, pattern: Pattern) -> None: ...


class SimulatedDriver:
    """Prints what the motor would have done. Used when no I2C device is present."""

    mode = "simulated"

    def fire(self, pattern: Pattern) -> None:
        effects = ", ".join(str(e) for e in pattern.effects)
        print(f"[pager:simulated] {pattern.label} (effects {effects})", flush=True)


class Drv2605Driver:
    """Real DRV2605L over I2C at address 0x5A."""

    mode = "hardware"

    def __init__(self) -> None:
        import board  # type: ignore[import-not-found]
        import busio  # type: ignore[import-not-found]
        import adafruit_drv2605  # type: ignore[import-not-found]

        self._i2c = busio.I2C(board.SCL, board.SDA)
        self._lib = adafruit_drv2605
        self._driver = adafruit_drv2605.DRV2605(self._i2c)

    def fire(self, pattern: Pattern) -> None:
        budget_ms = 0
        for effect in pattern.effects:
            if budget_ms >= MAX_PATTERN_MS:
                break
            self._driver.sequence[0] = self._lib.Effect(effect)
            self._driver.play()
            time.sleep(pattern.gap_ms / 1000.0)
            # An effect with no explicit gap still occupies roughly 50ms of motor time.
            budget_ms += pattern.gap_ms or 50
        self._driver.stop()


def make_driver() -> Driver:
    """Return the real driver when the hardware is present, otherwise simulated."""
    try:
        return Drv2605Driver()
    except Exception as exc:  # noqa: BLE001 - any import or bus failure means no hardware
        print(f"[pager] hardware unavailable ({exc.__class__.__name__}), running simulated", flush=True)
        return SimulatedDriver()


class PagerHandler(BaseHTTPRequestHandler):
    driver: Driver = SimulatedDriver()
    last_fired: float = 0.0

    def _json(self, code: int, payload: dict[str, object]) -> None:
        body = json.dumps(payload).encode()
        self.send_response(code)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802 - required by BaseHTTPRequestHandler
        if self.path.rstrip("/") in ("", "/health"):
            self._json(200, {"ok": True, "mode": PagerHandler.driver.mode})
            return
        self._json(404, {"error": "Not found."})

    def do_POST(self) -> None:  # noqa: N802 - required by BaseHTTPRequestHandler
        if self.path.rstrip("/") != "/pulse":
            self._json(404, {"error": "Not found."})
            return

        length = int(self.headers.get("content-length", 0))
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            self._json(400, {"error": "Body must be JSON."})
            return

        name = payload.get("pattern")
        pattern = PATTERNS.get(name) if isinstance(name, str) else None
        if pattern is None:
            self._json(400, {"error": "Unknown pattern.", "allowed": list(PATTERNS)})
            return

        now = time.monotonic()
        if now - PagerHandler.last_fired < MIN_INTERVAL_S:
            self._json(200, {"ok": True, "throttled": True, "mode": PagerHandler.driver.mode})
            return
        PagerHandler.last_fired = now

        PagerHandler.driver.fire(pattern)
        self._json(200, {"ok": True, "pattern": name, "mode": PagerHandler.driver.mode})

    def log_message(self, fmt: str, *args: object) -> None:
        return  # Quiet by default; the driver prints what matters.


def main() -> None:
    parser = argparse.ArgumentParser(description="DRV2605L haptic pager server.")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()

    PagerHandler.driver = make_driver()
    server = HTTPServer((args.host, args.port), PagerHandler)
    print(
        f"[pager] listening on {args.host}:{args.port} in {PagerHandler.driver.mode} mode",
        flush=True,
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[pager] stopped", flush=True)


if __name__ == "__main__":
    main()
