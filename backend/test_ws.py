"""Run: .venv\\Scripts\\python.exe backend\\test_ws.py"""
import json
import os
import tempfile
import threading
import time

import numpy as np
import simple_websocket
from werkzeug.serving import make_server

import app

app.CONFIG_PATH = os.path.join(tempfile.mkdtemp(), "cameras.json")
app.Camera.start = lambda self: None  # no real connections
api = app.app.test_client()
server = make_server("127.0.0.1", 0, app.app, threaded=True)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f"ws://127.0.0.1:{server.port}/ws"


def connect(origin=app.DASHBOARD_ORIGIN):
    return simple_websocket.Client.connect(URL, headers={"Origin": origin})


def next_status(ws, timeout=2):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        message = ws.receive(timeout=end - time.monotonic())
        if isinstance(message, str):
            return json.loads(message)
    raise AssertionError("no status received")


def frames(ws, seconds):
    """Collect binary frames for a while: {camera id: count}."""
    counts, end = {}, time.monotonic() + seconds
    while time.monotonic() < end:
        message = ws.receive(timeout=max(end - time.monotonic(), 0.01))
        if isinstance(message, bytes):
            cid = message[1:1 + message[0]].decode()
            assert message[1 + message[0]:][:2] == b"\xff\xd8", "not a JPEG"
            counts[cid] = counts.get(cid, 0) + 1
    return counts


# Other websites may not connect
for origin in ("http://evil.example", None):
    try:
        bad = simple_websocket.Client.connect(URL, headers={"Origin": origin} if origin else {})
        bad.receive(timeout=1)
        raise AssertionError(f"origin {origin} was allowed")
    except (simple_websocket.ConnectionError, simple_websocket.ConnectionClosed):
        pass

# Status arrives straight away, and again when something changes
ws = connect()
assert next_status(ws) == {"type": "status", "detector_ok": False, "locations": [], "alerts": []}
loc = api.post("/api/locations", json={"name": "Gate"}).json["id"]
cam = api.post(f"/api/locations/{loc}/cameras",
               json={"name": "Turnstile", "url": "rtsp://admin:s3cret@10.0.0.5/a"}).json["id"]
state = next_status(ws)
while not state["locations"] or not state["locations"][0]["cameras"]:
    state = next_status(ws)
assert state["locations"][0]["cameras"][0]["id"] == cam

# A fake live camera producing a new frame every 10 ms
camera = app.find_camera(cam)
camera.status = "live"
camera.update(np.zeros((90, 160, 3), np.uint8), [])
stop = threading.Event()


def produce():
    while not stop.is_set():
        with camera.lock:
            camera.latest = np.full((90, 160, 3), camera.seq % 255, np.uint8)
            camera.seq += 1
        time.sleep(0.01)


threading.Thread(target=produce, daemon=True).start()

# Nothing is sent until the screen asks; bad messages are ignored and the connection stays open
for junk in ("hello", "[1]", '{"type":"watch","cameras":[1]}', b"\x00\x01", '{"type":"watch","cameras":{"x":true}}'):
    ws.send(junk)
assert frames(ws, 0.5) == {}

# Frames arrive tagged with the camera, at about the speed asked for
ws.send(json.dumps({"type": "watch", "cameras": {cam: 5, "deleted1": 30}}))
counts = frames(ws, 2)
assert set(counts) == {cam} and 8 <= counts[cam] <= 14, counts  # 5 a second, give or take
ws.send(json.dumps({"type": "watch", "cameras": {cam: 1000}}))  # capped at MAX_FPS
counts = frames(ws, 2)
assert 40 <= counts[cam] <= 2 * app.MAX_FPS / 0.8 + 2, counts  # capped, give or take
ws.send(json.dumps({"type": "watch", "cameras": {}}))
frames(ws, 0.2)  # drain what was already on its way
assert frames(ws, 0.5) == {}

# The login is never sent
ws.send(json.dumps({"type": "watch", "cameras": {}}))
assert "s3cret" not in json.dumps(next_status(ws, timeout=6))

# Two screens share one encoded picture
other = connect()
ws.send(json.dumps({"type": "watch", "cameras": {cam: 30}}))
other.send(json.dumps({"type": "watch", "cameras": {cam: 30}}))
assert frames(ws, 0.5) and frames(other, 0.5)

stop.set()
ws.close()
other.close()
server.shutdown()
print("ok")
