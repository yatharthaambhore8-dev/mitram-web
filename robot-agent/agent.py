#!/usr/bin/env python3
"""MITRAM robot agent for the Raspberry Pi.

The robot's screen is a web page (/device). This small program does what a web page cannot: it reads the
SOS button, motion sensor, tilt sensor, battery and room temperature, and switches relays.

  python agent.py pair https://your-server ABCD2345     once, with the code from Care Connect > Robot
  python agent.py run                                   keep this running (see mitram-agent.service)
  python agent.py run --simulate                        no hardware: type events on the keyboard. Everything is sent as simulated
  python agent.py kiosk                                 open the robot screen with the same pairing

STATUS: the network part is tested against the MITRAM server. The GPIO and I2C parts follow the documentation of
the parts and have NOT been tested on a physical robot. Check the wiring, pins and thresholds before relying on them.
"""
import argparse
import asyncio
import glob
import json
import math
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HOME = Path(os.environ.get("MITRAM_HOME", Path.home() / ".mitram"))
CONF = HOME / "robot.json"

# Wiring (BCM numbers). Leave a value empty to switch that part off.
SOS_PIN = os.environ.get("SOS_PIN", "17")
MOTION_PIN = os.environ.get("MOTION_PIN", "27")
RELAY_PINS = {int(p) for p in os.environ.get("RELAY_PINS", "22,23,24,25").split(",") if p.strip()}  # only these may be switched
RELAY_ACTIVE_LOW = os.environ.get("RELAY_ACTIVE_LOW", "1") == "1"
IMU_ADDRESS = os.environ.get("IMU_ADDRESS", "0x68")  # MPU-6050
IMU_PLACE = os.environ.get("IMU_PLACE", "robot")     # robot: notice that the robot tipped over. worn: look for a person's fall


# ------------------------------------------------------------------ talking to the server
def http(conf, path, body=None, method=None):
    data = None if body is None else json.dumps(body).encode()
    r = urllib.request.Request(conf["server"] + "/api" + path, data, {"Content-Type": "application/json", "User-Agent": "mitram-agent"}, method=method or ("POST" if data else "GET"))
    if conf.get("token"):
        r.add_header("Authorization", "Bearer " + conf["token"])
    with urllib.request.urlopen(r, timeout=15) as x:
        return json.loads(x.read() or b"null")


def load():
    if not CONF.exists():
        sys.exit("Not paired yet. Run: python agent.py pair <server> <code>")
    return json.loads(CONF.read_text())


def pair(server, code):
    conf = {"server": server.rstrip("/")}
    if not conf["server"].startswith("https://") and not any(h in conf["server"] for h in ("//localhost", "//127.0.0.1")):
        print("Warning: without https the camera, the microphone and the pairing token are not protected.")
    try:
        conf["token"] = http(conf, "/robot/pair", {"code": code})["token"]
    except urllib.error.HTTPError as e:
        sys.exit(json.loads(e.read()).get("detail", str(e)))
    HOME.mkdir(parents=True, exist_ok=True)
    CONF.touch(mode=0o600)
    CONF.write_text(json.dumps(conf))
    print("Paired. Next: python agent.py run")


# ------------------------------------------------------------------ deciding what a movement means (pure, so it can be tested)
class TiltWatch:
    """The robot lies on its side for two seconds: reported once, as unusual activity."""
    def __init__(self, degrees=55, seconds=2.0):
        self.degrees, self.seconds, self.since, self.told = degrees, seconds, None, False

    def feed(self, x, y, z, t):
        g = math.sqrt(x * x + y * y + z * z) or 1
        if math.degrees(math.acos(max(-1, min(1, z / g)))) < self.degrees:
            self.since, self.told = None, False
            return None
        self.since = self.since if self.since is not None else t
        if not self.told and t - self.since >= self.seconds:
            self.told = True
            return "unusual"


class FallWatch:
    """A short free fall followed by a hard impact. A simple rule: it misses some falls and reports some knocks."""
    def __init__(self, low=0.5, high=2.5, window=1.0, quiet=30):
        self.low, self.high, self.window, self.quiet, self.drop, self.last = low, high, window, quiet, None, -1e9

    def feed(self, x, y, z, t):
        g = math.sqrt(x * x + y * y + z * z)
        if g < self.low:
            self.drop = t
        elif g > self.high and self.drop is not None and t - self.drop <= self.window and t - self.last > self.quiet:
            self.last, self.drop = t, None
            return "fall"


# ------------------------------------------------------------------ hardware
def read_battery():
    """Only if the power board offers a Linux power-supply driver. Otherwise nothing is reported, never a guess."""
    for d in glob.glob("/sys/class/power_supply/*"):
        try:
            return int(Path(d, "capacity").read_text()), Path(d, "status").read_text().strip() in ("Charging", "Full")
        except (OSError, ValueError):
            continue
    return None


def read_room_temperature():
    """A DS18B20 sensor on the 1-Wire bus. The processor's own temperature says nothing about the room."""
    for f in glob.glob("/sys/bus/w1/devices/28-*/temperature"):
        try:
            return int(Path(f).read_text()) / 1000
        except (OSError, ValueError):
            continue
    return None


class Hardware:
    def __init__(self, emit):
        from gpiozero import Button, MotionSensor
        self.relays, self.parts = {}, []
        if SOS_PIN:
            b = Button(int(SOS_PIN), hold_time=1)  # held for a second, so a brush against it does nothing
            b.when_held = lambda: emit("/robot/alert", {"kind": "sos"})
            self.parts.append(b)
        if MOTION_PIN:
            m, last = MotionSensor(int(MOTION_PIN)), [0.0]

            def moved():
                if time.monotonic() - last[0] > 1800:
                    last[0] = time.monotonic()
                    emit("/robot/activity", {"kind": "movement"})
            m.when_motion = moved
            self.parts.append(m)

    def relay(self, pin, on):
        from gpiozero import OutputDevice
        if pin not in RELAY_PINS:
            print(f"GPIO {pin} is not in RELAY_PINS, so it was not switched")
            return False
        if pin not in self.relays:
            self.relays[pin] = OutputDevice(pin, active_high=not RELAY_ACTIVE_LOW, initial_value=None)
        (self.relays[pin].on if on else self.relays[pin].off)()
        return True


async def watch_imu(emit):
    if not IMU_ADDRESS:
        return
    try:
        from smbus2 import SMBus
        bus, addr = SMBus(1), int(IMU_ADDRESS, 16)
        bus.write_byte_data(addr, 0x6B, 0)     # wake up
        bus.write_byte_data(addr, 0x1C, 0x10)  # range of 8 g
    except (ImportError, OSError) as e:
        print("Tilt sensor not used:", e)
        return
    w = FallWatch() if IMU_PLACE == "worn" else TiltWatch()
    while True:
        try:
            d = bus.read_i2c_block_data(addr, 0x3B, 6)
            x, y, z = (int.from_bytes(bytes(d[i:i + 2]), "big", signed=True) / 4096 for i in (0, 2, 4))
            if kind := w.feed(x, y, z, time.monotonic()):
                emit("/robot/alert", {"kind": kind})
        except OSError:
            await asyncio.sleep(2)
        await asyncio.sleep(0.02)


# ------------------------------------------------------------------ the running agent
async def run(simulate):
    from websockets.asyncio.client import connect
    from websockets.exceptions import ConnectionClosed
    conf, loop, box = load(), asyncio.get_running_loop(), asyncio.Queue()

    def emit(path, body):  # may be called from the GPIO threads
        loop.call_soon_threadsafe(box.put_nowait, (path, body))

    async def sender():
        """Alerts wait here while the internet is down and are sent as soon as it returns."""
        while True:
            path, body = await box.get()
            while True:
                try:
                    await asyncio.to_thread(http, conf, path, body)
                    print("sent", path, body)
                except urllib.error.HTTPError as e:
                    if e.code >= 500 or e.code == 429:
                        await asyncio.sleep(5)
                        continue
                    print("not accepted", path, e.code, json.loads(e.read() or b"{}").get("detail"))
                except OSError:
                    await asyncio.sleep(5)
                    continue
                break

    async def readings():
        while True:
            b, t = read_battery(), read_room_temperature()
            if b or t is not None:
                emit("/robot/telemetry", {"battery": b[0] if b else None, "charging": b[1] if b else None, "temperature_c": t})
            await asyncio.sleep(300)

    async def keyboard():
        print("SIMULATION. Type: sos, fall, unusual, battery <0-100>, temperature <degrees>. Nothing here is a real reading.")
        while line := await asyncio.to_thread(sys.stdin.readline):
            k, _, v = line.strip().partition(" ")
            if k in ("sos", "fall", "unusual"):
                emit("/robot/alert", {"kind": k, "simulated": True})
            elif k in ("battery", "temperature") and v.replace(".", "", 1).isdigit():
                emit("/robot/telemetry", {"battery": int(float(v)), "charging": False, "simulated": True} if k == "battery" else {"temperature_c": float(v), "simulated": True})
            elif k:
                print("Not understood")

    hw = None
    if not simulate:
        try:
            hw = Hardware(emit)
        except Exception as e:  # no GPIO on this computer
            sys.exit(f"GPIO is not available here ({e}). On a computer without hardware use: python agent.py run --simulate")
    _jobs = [asyncio.create_task(c) for c in ([sender(), keyboard()] if simulate else [sender(), readings(), watch_imu(emit)])]

    async for ws in connect(conf["server"].replace("http", "ws", 1) + "/api/ws"):
        try:
            await ws.send(json.dumps({"type": "auth", "token": conf["token"]}))

            async def beat():
                while True:
                    await asyncio.sleep(25)
                    await ws.send('{"type":"ping"}')
            pulse = asyncio.create_task(beat())
            try:
                async for raw in ws:
                    m = json.loads(raw)
                    if m.get("event") == "ready":
                        print("connected")
                    elif m.get("event") == "device.command":
                        d = m["data"]
                        # without hardware nothing moved, so the app is told that it did not work
                        ok = bool(hw) and d["gpio_pin"] is not None and hw.relay(d["gpio_pin"], d["is_on"])
                        emit(f"/robot/devices/{d['id']}/ack", {"is_on": d["is_on"], "ok": ok})
            finally:
                pulse.cancel()
        except ConnectionClosed:
            pass
        if ws.close_code == 4401:
            print("This robot was removed or paired again. Pair it with a new code.")
            os._exit(3)  # at once, even while a thread waits for the keyboard; systemd does not restart on code 3
        print("connection lost, trying again")
        await asyncio.sleep(2)


def kiosk():
    conf = load()
    b = next((x for x in ("chromium", "chromium-browser", "google-chrome") if shutil.which(x)), None)
    if not b:
        sys.exit("Chromium was not found")
    # The token is after '#', so it is never sent to a server or written to its logs. The camera prompt is accepted for this one screen.
    subprocess.run([b, "--kiosk", "--noerrdialogs", "--disable-session-crashed-bubble", "--autoplay-policy=no-user-gesture-required",
                    "--use-fake-ui-for-media-stream", f"{conf['server']}/device?kiosk#token={conf['token']}"], check=False)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="cmd", required=True)
    a = s.add_parser("pair"); a.add_argument("server"); a.add_argument("code")
    s.add_parser("run").add_argument("--simulate", action="store_true")
    s.add_parser("kiosk")
    o = p.parse_args()
    try:
        pair(o.server, o.code) if o.cmd == "pair" else kiosk() if o.cmd == "kiosk" else asyncio.run(run(o.simulate))
    except KeyboardInterrupt:
        pass
