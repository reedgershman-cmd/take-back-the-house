# Raspberry Pi setup

Hardware is optional. Both scripts run unchanged on a laptop with no camera and no I2C bus,
falling back to simulated drivers. Nothing in the web app requires a Pi.

## Parts

- Raspberry Pi Zero 2 W
- Camera Module 3 (with the Zero-format ribbon cable, which is narrower than the full-size Pi cable)
- Adafruit DRV2605L haptic driver breakout
- Coin ERM vibration motor

## Wiring

DRV2605L to the Pi Zero 2 W header:

| DRV2605L | Pi pin | Signal |
| --- | --- | --- |
| VIN | 1 | 3V3 |
| GND | 6 | GND |
| SDA | 3 | GPIO2 / I2C1 SDA |
| SCL | 5 | GPIO3 / I2C1 SCL |

The coin motor solders to the two motor output pads on the breakout. Polarity does not
matter for an ERM.

## Enable I2C

```bash
sudo raspi-config     # Interface Options, then I2C, then Yes
sudo reboot
```

Confirm the device is on the bus. The DRV2605L answers at 0x5A:

```bash
sudo apt install -y i2c-tools
i2cdetect -y 1
```

If 0x5A does not appear, the wiring is wrong or I2C is still disabled. The scripts will run
simulated in that case rather than failing, so check `i2cdetect` rather than trusting that a
clean startup means the motor is live.

## Install

```bash
sudo apt install -y python3-picamera2
python3 -m venv --system-site-packages .venv
source .venv/bin/activate
pip install -r requirements.txt
```

`--system-site-packages` matters: `picamera2` is installed via apt and is not visible to a
plain venv.

## Run

```bash
python3 pager.py --host 0.0.0.0 --port 8080
python3 camera_stream.py --host 0.0.0.0 --port 8081
```

Each prints whether it came up in `hardware` or `simulated` mode. Read that line rather than
assuming.

Test a pulse by hand:

```bash
curl -X POST http://localhost:8080/pulse \
  -H 'content-type: application/json' \
  -d '{"pattern":"deviation"}'
```

## Point the web app at the Pi

```bash
export PI_PAGER_URL=http://raspberrypi.local:8080/pulse
npm run dev
```

The Pi and the laptop must be on the same network. Vercel cannot reach a Pi on a local LAN,
so the deployed site always runs the pager simulated. For the stage demo, serve the app from
the laptop.

## Camera notes

The Zero 2 W is weak, and Camera Module 3 output has to be scaled down before it can be
encoded in real time. 640x480 at 15fps is what actually holds up; 1080p will drop frames and
heat the board. That resolution is set as the default in `camera_stream.py` for that reason,
not as a placeholder.

The pattern vocabulary the pager fires is documented in
[`../docs/SIGNAL_PROTOCOL.md`](../docs/SIGNAL_PROTOCOL.md).
