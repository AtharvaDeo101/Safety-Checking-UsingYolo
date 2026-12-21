"""SafetyAI backend: watches every CCTV camera in cameras.json and flags missing safety gear."""
import json
import os
import threading
import time
import uuid
from collections import deque
from urllib.parse import urlsplit

import cv2
import torch
from flask import Flask, Response, jsonify, request
from flask_cors import CORS
from ultralytics import YOLO

app = Flask(__name__)
CORS(app,
     origins=["http://localhost:3000"],
     allow_headers=["Content-Type"],
     methods=["GET", "POST", "DELETE", "OPTIONS"])

# ---------- 1. Model ----------
device = "cuda" if torch.cuda.is_available() else "cpu"
print(f"[INFO] Using device: {device}")

model_path = os.path.join(os.path.dirname(__file__), "models", "best.pt")
if not os.path.exists(model_path):
    raise FileNotFoundError(f"Model not found at {model_path}")

model = YOLO(model_path)
model.to(device)

# ---------- 2. Configuration ----------
# Holds camera logins, so it is listed in .gitignore.
CONFIG_PATH = os.path.join(os.path.dirname(__file__), "cameras.json")
MAX_WIDTH = 960            # frames are shrunk to this width before detection
IMAGE_SIZE = 640 if device == "cuda" else 320
DETECT_INTERVAL = 0.1      # seconds between passes over all cameras
BATCH_SIZE = 8
JPEG_QUALITY = 80
CONNECT_TIMEOUT_MS = 10000
RETRY_DELAY = 5            # seconds before reconnecting to a lost camera
ALERT_AFTER = 3            # detections in a row before an alert is logged
ALERT_COOLDOWN = 30        # seconds a camera must be clear before a new incident is logged

# ---------- 3. Detection helpers ----------
GEAR_CLASSES = {"hardhat", "mask", "safety vest", "safety_vest", "vest"}
MISSING_LABELS = {"no-hardhat": "Hard hat", "no-mask": "Mask", "no-safety vest": "Safety vest"}


def is_missing_gear(class_name):
    """The model names these NO-Hardhat, NO-Mask and NO-Safety Vest."""
    name = class_name.lower()
    return name.startswith("no-") or "without" in name


def count_persons(boxes):
    """
    Return (total, without_gear, with_gear), counting people rather than gear items,
    so one person missing a hardhat and a vest is one violation.
    ponytail: matches gear to a person by box centre, so overlapping people can share
    a violation; use pose or best-overlap matching if crowds matter.
    """
    persons = [b for b in boxes if b[5].lower() == "person"]

    def has(person, items):
        return any(person[0] <= (b[0] + b[2]) / 2 <= person[2] and
                   person[1] <= (b[1] + b[3]) / 2 <= person[3] for b in items)

    missing = [b for b in boxes if b[6]]
    gear = [b for b in boxes if b[5].lower() in GEAR_CLASSES]
    without = sum(has(p, missing) for p in persons)
    with_gear = sum(has(p, gear) and not has(p, missing) for p in persons)
    return len(persons), without, with_gear


def draw(frame, boxes):
    for x1, y1, x2, y2, conf, name, missing in boxes:
        color = (0, 0, 255) if missing else (0, 255, 0)
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
        cv2.putText(frame, f"{name} {conf:.2f}", (x1, max(y1 - 8, 14)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
    return frame


# ---------- 4. Cameras ----------
alerts = deque(maxlen=50)  # newest first, kept in memory only


class Camera:
    """One CCTV stream. Keeps itself connected until stop() is called."""

    def __init__(self, id, name, url):
        self.id, self.name, self.url = id, name, url
        self.status = "connecting"   # connecting | live | offline
        self.lock = threading.Lock()
        self.stopped = threading.Event()
        self.streak = 0
        self.last_alert = float("-inf")
        self.clear()

    def clear(self):
        with self.lock:
            self.raw = self.annotated = None
            self.people = self.without_gear = 0
            self.missing = []

    def start(self):
        threading.Thread(target=self.run, daemon=True).start()

    def stop(self):
        self.stopped.set()

    def run(self):
        while not self.stopped.is_set():
            cap = cv2.VideoCapture(self.url, cv2.CAP_FFMPEG, [
                cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, CONNECT_TIMEOUT_MS,
                cv2.CAP_PROP_READ_TIMEOUT_MSEC, CONNECT_TIMEOUT_MS])
            while not self.stopped.is_set():
                ok, frame = cap.read()
                if not ok:
                    break
                h, w = frame.shape[:2]
                if w > MAX_WIDTH:
                    frame = cv2.resize(frame, (MAX_WIDTH, h * MAX_WIDTH // w))
                with self.lock:
                    self.raw = frame
                self.status = "live"
            cap.release()
            # Never leave an old picture or an old "all clear" on screen.
            self.status = "offline"
            self.clear()
            self.stopped.wait(RETRY_DELAY)

    def take_frame(self):
        """The newest frame that has not been checked yet, or None."""
        with self.lock:
            frame, self.raw = self.raw, None
            return frame

    def update(self, frame, boxes):
        people, without, _ = count_persons(boxes)
        missing = sorted({MISSING_LABELS.get(b[5].lower(), b[5]) for b in boxes if b[6]})
        annotated = draw(frame, boxes)
        with self.lock:
            if self.status != "live":
                return
            self.annotated = annotated
            self.people, self.without_gear, self.missing = people, without, missing
        self.streak = self.streak + 1 if missing else 0
        now = time.monotonic()
        # One alert per incident: when missing gear has been seen a few times in a row,
        # and not again until the camera has been clear for a moment.
        if self.streak == ALERT_AFTER and now - self.last_alert > ALERT_COOLDOWN:
            self.last_alert = now
            alerts.appendleft({"id": uuid.uuid4().hex, "camera_id": self.id,
                               "missing": missing, "time": time.time()})
        if self.streak >= ALERT_AFTER:
            self.last_alert = now  # still the same incident

    def to_json(self):
        with self.lock:
            return {"id": self.id, "name": self.name, "status": self.status,
                    "address": urlsplit(self.url).hostname,  # never the login
                    "people": self.people, "without_gear": self.without_gear,
                    "missing": self.missing}


# ---------- 5. Locations ----------
# [{"id", "name", "cameras": [Camera, ...]}, ...]
locations = []
locations_lock = threading.RLock()


def load_locations():
    if not os.path.exists(CONFIG_PATH):
        return
    with open(CONFIG_PATH, encoding="utf-8") as f:
        data = json.load(f)
    with locations_lock:
        locations[:] = [{**loc, "cameras": [Camera(**c) for c in loc["cameras"]]} for loc in data]


def save_locations():
    """Call with locations_lock held. Writes a new file first so a crash cannot lose the list."""
    data = [{**loc, "cameras": [{"id": c.id, "name": c.name, "url": c.url} for c in loc["cameras"]]}
            for loc in locations]
    tmp = CONFIG_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    os.replace(tmp, CONFIG_PATH)


def all_cameras():
    with locations_lock:
        return [c for loc in locations for c in loc["cameras"]]


def find_camera(camera_id):
    return next((c for c in all_cameras() if c.id == camera_id), None)


# ---------- 6. Detector ----------
last_pass = float("-inf")


def detector_thread():
    """One model shared by every camera, checking their newest frames together."""
    global last_pass
    while True:
        started = time.monotonic()
        try:
            work = [(c, f) for c in all_cameras() if (f := c.take_frame()) is not None]
            for i in range(0, len(work), BATCH_SIZE):
                batch = work[i:i + BATCH_SIZE]
                results = model([f for _, f in batch], imgsz=IMAGE_SIZE, verbose=False, device=device)
                for (camera, frame), result in zip(batch, results):
                    boxes = []
                    for (x1, y1, x2, y2), conf, cls in zip(result.boxes.xyxy.tolist(),
                                                           result.boxes.conf.tolist(),
                                                           result.boxes.cls.tolist()):
                        name = result.names[int(cls)]
                        boxes.append((int(x1), int(y1), int(x2), int(y2), conf, name, is_missing_gear(name)))
                    camera.update(frame, boxes)
            last_pass = time.monotonic()
        except Exception as e:  # keep watching; the dashboard shows "Detector offline" meanwhile
            print(f"[ERROR] Detection failed: {e}")
            time.sleep(1)
        time.sleep(max(0.01, DETECT_INTERVAL - (time.monotonic() - started)))


# ---------- 7. API ----------
def text_field(data, key):
    value = data.get(key) if isinstance(data, dict) else None
    return value.strip() if isinstance(value, str) else ""


def error(message, code=400):
    return jsonify({"error": message}), code


@app.get("/api/status")
def status():
    """Everything the dashboard needs, in one call."""
    with locations_lock:
        data = [{"id": loc["id"], "name": loc["name"], "cameras": [c.to_json() for c in loc["cameras"]]}
                for loc in locations]
    return jsonify({"detector_ok": time.monotonic() - last_pass < 10,
                    "locations": data, "alerts": list(alerts)})


@app.post("/api/locations")
def add_location():
    name = text_field(request.get_json(silent=True), "name")
    if not name or len(name) > 60:
        return error("Enter a location name of up to 60 characters.")
    with locations_lock:
        if any(loc["name"].lower() == name.lower() for loc in locations):
            return error("A location with that name already exists.")
        location = {"id": uuid.uuid4().hex[:8], "name": name, "cameras": []}
        locations.append(location)
        save_locations()
    return jsonify({"id": location["id"]}), 201


@app.delete("/api/locations/<location_id>")
def delete_location(location_id):
    with locations_lock:
        location = next((loc for loc in locations if loc["id"] == location_id), None)
        if location is None:
            return error("That location no longer exists.", 404)
        locations.remove(location)
        save_locations()
    for camera in location["cameras"]:
        camera.stop()
    return "", 204


@app.post("/api/locations/<location_id>/cameras")
def add_camera(location_id):
    data = request.get_json(silent=True)
    name, url = text_field(data, "name"), text_field(data, "url")
    if not name or len(name) > 60:
        return error("Enter a camera name of up to 60 characters.")
    try:
        parts = urlsplit(url)
        valid = parts.scheme in ("rtsp", "rtsps") and bool(parts.hostname)
    except ValueError:
        valid = False
    if not valid:
        return error("Enter a CCTV link that starts with rtsp://")
    with locations_lock:
        location = next((loc for loc in locations if loc["id"] == location_id), None)
        if location is None:
            return error("That location no longer exists.", 404)
        camera = Camera(uuid.uuid4().hex[:8], name, url)
        location["cameras"].append(camera)
        save_locations()
    camera.start()
    return jsonify({"id": camera.id}), 201


@app.delete("/api/cameras/<camera_id>")
def delete_camera(camera_id):
    with locations_lock:
        camera = find_camera(camera_id)
        if camera is None:
            return error("That camera no longer exists.", 404)
        for loc in locations:
            if camera in loc["cameras"]:
                loc["cameras"].remove(camera)
        save_locations()
    camera.stop()
    return "", 204


@app.get("/api/cameras/<camera_id>/snapshot")
def snapshot(camera_id):
    """
    Newest checked frame. The dashboard asks for these repeatedly instead of holding a
    video stream open, because browsers allow only six open connections per server.
    """
    camera = find_camera(camera_id)
    frame = camera.annotated if camera else None
    if frame is None:
        return error("No picture from this camera.", 404)
    _, buffer = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
    return Response(buffer.tobytes(), mimetype="image/jpeg", headers={"Cache-Control": "no-store"})


# ---------- 8. Run ----------
def start():
    load_locations()
    for camera in all_cameras():
        camera.start()
    threading.Thread(target=detector_thread, daemon=True).start()


if __name__ == "__main__":
    start()
    app.run(host="localhost", port=5000, threaded=True)
