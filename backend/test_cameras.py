"""Run: .venv\\Scripts\\python.exe backend\\test_cameras.py"""
import json
import os
import tempfile

import numpy as np

import app

app.CONFIG_PATH = os.path.join(tempfile.mkdtemp(), "cameras.json")
app.Camera.start = lambda self: None  # no real connections
api = app.app.test_client()

# Locations
loc = api.post("/api/locations", json={"name": " North gate "}).json["id"]
assert api.post("/api/locations", json={"name": "north GATE"}).status_code == 400
assert api.post("/api/locations", json={"name": " "}).status_code == 400
assert api.post("/api/locations", json=["x"]).status_code == 400
assert api.post("/api/locations", data='{"name": "Form"}').status_code == 400  # JSON only

# Cameras: RTSP only
for bad in ("", "0", "C:/video.mp4", "file:///etc/passwd", "http://cam/video", "rtsp://", "rtsp://[bad"):
    assert api.post(f"/api/locations/{loc}/cameras", json={"name": "c", "url": bad}).status_code == 400, bad
assert api.post("/api/locations/nope/cameras", json={"name": "c", "url": "rtsp://h/1"}).status_code == 404
cam = api.post(f"/api/locations/{loc}/cameras",
               json={"name": "Turnstile", "url": "rtsp://admin:s3cret@10.0.0.5:554/a?password=s3cret"}).json["id"]

# The login is saved for the backend but never sent to the browser
body = api.get("/api/status").text
assert "s3cret" not in body and "admin" not in body and "10.0.0.5" in body
assert "s3cret" in open(app.CONFIG_PATH).read()

# An alert is logged once, after three detections in a row
camera = app.find_camera(cam)
frame = np.zeros((300, 300, 3), np.uint8)
bad_boxes = [(0, 0, 100, 300, .9, "Person", False), (30, 0, 70, 40, .9, "NO-Hardhat", True)]
camera.update(frame, bad_boxes)
assert camera.boxes is None  # ignored while not live
camera.latest = frame
camera.status = "live"
for expected in (0, 0, 1, 1, 1, 1):  # a long incident is still one alert
    camera.update(frame.copy(), bad_boxes)
    assert len(app.alerts) == expected, (len(app.alerts), expected)
camera.update(frame.copy(), [])          # clear for a moment, then back: same incident
for _ in range(3):
    camera.update(frame.copy(), bad_boxes)
assert len(app.alerts) == 1
camera.last_alert -= app.ALERT_COOLDOWN + 1  # clear for longer: a new incident
camera.update(frame.copy(), [])
for _ in range(3):
    camera.update(frame.copy(), bad_boxes)
assert len(app.alerts) == 2
state = camera.to_json()
assert (state["people"], state["without_gear"], state["missing"]) == (1, 1, ["Hard hat"])
assert api.get(f"/api/cameras/{cam}/snapshot").mimetype == "image/jpeg"

# Losing the camera clears the picture
camera.clear()
assert api.get(f"/api/cameras/{cam}/snapshot").status_code == 404

# Survives a restart
app.load_locations()
assert app.find_camera(cam).name == "Turnstile"

# Delete
assert api.delete(f"/api/cameras/{cam}").status_code == 204
assert api.delete(f"/api/cameras/{cam}").status_code == 404
assert api.delete(f"/api/locations/{loc}").status_code == 204
assert json.load(open(app.CONFIG_PATH)) == []
print("ok")
