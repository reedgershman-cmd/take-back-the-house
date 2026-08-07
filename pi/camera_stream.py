"""MJPEG table stream for the Raspberry Pi Zero 2 W.

Serves the overhead table view at GET /stream.mjpg using picamera2.

Hardware is optional. Without picamera2 or a camera this falls back to a synthetic
test pattern generator, so the file runs unchanged on a laptop.

Resolution is 640x480 at 15fps. That is not a placeholder: the Zero 2 W cannot
encode Camera Module 3 output at 1080p in real time without dropping frames and
heating the board, and the card-sized detail we need survives the downscale.

    python3 camera_stream.py --host 0.0.0.0 --port 8081
"""

from __future__ import annotations

import argparse
import io
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Iterator, Protocol

WIDTH = 640
HEIGHT = 480
FPS = 15
FRAME_INTERVAL_S = 1.0 / FPS


class FrameSource(Protocol):
    """Yields JPEG-encoded frames."""

    mode: str

    def frames(self) -> Iterator[bytes]: ...


class SyntheticSource:
    """Moving test pattern. Used when no camera is present."""

    mode = "simulated"

    def frames(self) -> Iterator[bytes]:
        try:
            from PIL import Image, ImageDraw  # type: ignore[import-not-found]
        except ImportError:
            # No imaging library either. Emit a fixed one-pixel JPEG so the
            # endpoint still answers and the failure is obvious rather than silent.
            blank = bytes.fromhex(
                "ffd8ffdb004300ff" + "00" * 63 + "ffc0000b080001000101011100"
                "ffc40014000100000000000000000000000000000003ffda0008010100003f00"
                "7fffd9"
            )
            while True:
                yield blank
                time.sleep(FRAME_INTERVAL_S)
            return

        frame = 0
        while True:
            image = Image.new("RGB", (WIDTH, HEIGHT), (4, 53, 29))
            draw = ImageDraw.Draw(image)
            offset = (frame * 4) % WIDTH
            draw.rectangle([offset, 200, offset + 90, 330], fill=(245, 245, 240))
            draw.text((16, 16), "simulated table view, no camera attached", fill=(245, 196, 81))
            buffer = io.BytesIO()
            image.save(buffer, format="JPEG", quality=70)
            yield buffer.getvalue()
            frame += 1
            time.sleep(FRAME_INTERVAL_S)


class PiCameraSource:
    """Camera Module 3 via picamera2."""

    mode = "hardware"

    def __init__(self) -> None:
        from picamera2 import Picamera2  # type: ignore[import-not-found]

        self._camera = Picamera2()
        config = self._camera.create_video_configuration(
            main={"size": (WIDTH, HEIGHT), "format": "RGB888"},
            controls={"FrameDurationLimits": (int(1e6 / FPS), int(1e6 / FPS))},
        )
        self._camera.configure(config)
        self._camera.start()
        time.sleep(1.0)  # Let auto-exposure settle before the first frame.

    def frames(self) -> Iterator[bytes]:
        from PIL import Image  # type: ignore[import-not-found]

        while True:
            array = self._camera.capture_array()
            buffer = io.BytesIO()
            Image.fromarray(array).save(buffer, format="JPEG", quality=70)
            yield buffer.getvalue()
            time.sleep(FRAME_INTERVAL_S)


def make_source() -> FrameSource:
    """Return the camera when present, otherwise the synthetic pattern."""
    try:
        return PiCameraSource()
    except Exception as exc:  # noqa: BLE001 - any import or device failure means no camera
        print(
            f"[camera] unavailable ({exc.__class__.__name__}), serving synthetic pattern",
            flush=True,
        )
        return SyntheticSource()


class StreamHandler(BaseHTTPRequestHandler):
    source: FrameSource = SyntheticSource()

    def do_GET(self) -> None:  # noqa: N802 - required by BaseHTTPRequestHandler
        if self.path.rstrip("/") in ("", "/health"):
            self.send_response(200)
            self.send_header("content-type", "application/json")
            self.end_headers()
            self.wfile.write(
                f'{{"ok":true,"mode":"{StreamHandler.source.mode}",'
                f'"width":{WIDTH},"height":{HEIGHT},"fps":{FPS}}}'.encode()
            )
            return

        if self.path.rstrip("/") != "/stream.mjpg":
            self.send_error(404)
            return

        self.send_response(200)
        self.send_header("age", "0")
        self.send_header("cache-control", "no-cache, private")
        self.send_header("content-type", "multipart/x-mixed-replace; boundary=FRAME")
        self.end_headers()
        try:
            for jpeg in StreamHandler.source.frames():
                self.wfile.write(b"--FRAME\r\n")
                self.send_header("content-type", "image/jpeg")
                self.send_header("content-length", str(len(jpeg)))
                self.end_headers()
                self.wfile.write(jpeg)
                self.wfile.write(b"\r\n")
        except (BrokenPipeError, ConnectionResetError):
            return  # Viewer closed the tab.

    def log_message(self, fmt: str, *args: object) -> None:
        return


def main() -> None:
    parser = argparse.ArgumentParser(description="MJPEG table stream.")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8081)
    args = parser.parse_args()

    StreamHandler.source = make_source()
    server = ThreadingHTTPServer((args.host, args.port), StreamHandler)
    print(
        f"[camera] {WIDTH}x{HEIGHT}@{FPS} on {args.host}:{args.port} "
        f"in {StreamHandler.source.mode} mode",
        flush=True,
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[camera] stopped", flush=True)


if __name__ == "__main__":
    main()
