import os
import signal
import time
import csv
import threading
import queue
from collections import defaultdict

import cv2
import numpy as np
import torch
from ultralytics import YOLO

from util import read_license_plate, write_csv  # keep your util if needed

# -------------------- Basic setup --------------------
os.environ['OPENCV_FFMPEG_CAPTURE_OPTIONS'] = 'rtsp_transport;tcp'
should_exit = False


def signal_handler(sig, frame):
    global should_exit
    should_exit = True
    print("\nReceived shutdown signal. Finishing current frame...")


signal.signal(signal.SIGINT, signal_handler)

device = 'cuda' if torch.cuda.is_available() else 'cpu'
print(f"Using device: {device}")
if device == 'cuda':
    print(f"GPU: {torch.cuda.get_device_name(0)}")
    print(f"GPU Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB")

# -------------------- Models --------------------
coco_model = YOLO(
    r'C:\Users\deoat\Desktop\Safety-Checking-UsingYolo\backend\models\yolov8n.pt'
)
license_plate_detector = YOLO(
    r'C:\Users\deoat\Desktop\Safety-Checking-UsingYolo\backend\models\licence_plate.pt'
)

if device == 'cuda':
    coco_model.to(device)
    license_plate_detector.to(device)
    print("Models moved to GPU successfully!")

gpu_available = torch.cuda.is_available()
print(f"GPU available for OCR: {gpu_available}")

# -------------------- Parameters / thresholds --------------------
# per‑track de‑dup (avoid OCR spam while same car is in view)
plate_seen_per_track = defaultdict(set)

# time‑based global de‑dup: plate -> last_write_timestamp
last_logged_plates = {}
PLATE_COOLDOWN_SEC = 10 * 60          # 10 minutes – change as needed

MIN_OCR_CONF = 0.4   # a bit higher to reduce noise
MIN_LP_CONF = 0.3
MIN_VEH_CONF = 0.3

# video source – replace with your RTSP URL in production
video_path = r"C:\Users\deoat\Downloads\2103099-uhd_3840_2160_30fps.mp4"
output_csv = './test.csv'

# OPTIMIZATION: tune these based on load
skip_frames = 3          # process every 3rd frame
write_interval = 50      # flush to CSV after this many detections (or time‑based below)
flush_timeout_sec = 5    # max seconds to wait before forcing a flush

# COCO vehicle classes: car(2), motorbike(3), bus(5), truck(7)
vehicles = [2, 3, 5, 7]

# -------------------- Thread‑safe queue for CSV writer --------------------
detect_queue = queue.Queue()


def csv_writer_thread(stop_event):
    """Background thread that writes detection dicts to CSV."""
    file_exists = os.path.isfile(output_csv)
    with open(output_csv, 'a', newline='', encoding='utf-8') as f:
        fieldnames = [
            'timestamp', 'frame_number', 'track_id',
            'vehicle_bbox', 'vehicle_confidence',
            'plate_bbox', 'plate_detection_confidence',
            'ocr_text', 'ocr_confidence', 'normalized_text'
        ]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        if not file_exists:
            writer.writeheader()

        buffer = []
        last_flush = time.time()
        while not stop_event.is_set() or not detect_queue.empty():
            try:
                # wait briefly for new items
                item = detect_queue.get(timeout=0.5)
                buffer.append(item)
            except queue.Empty:
                item = None

            # flush conditions: size threshold OR timeout elapsed
            now = time.time()
            if len(buffer) >= write_interval or (now - last_flush) >= flush_timeout_sec:
                if buffer:
                    for rec in buffer:
                        rec = rec.copy()
                        rec['vehicle_bbox'] = str(rec['vehicle_bbox'])
                        rec['plate_bbox'] = str(rec['plate_bbox'])
                        writer.writerow(rec)
                    f.flush()          # ensure data hits disk
                    print(f"\nFlushed {len(buffer)} rows to {output_csv}")
                    buffer.clear()
                    last_flush = now
                if item is not None:
                    detect_queue.task_done()


# start writer thread
stop_event = threading.Event()
writer_thread = threading.Thread(target=csv_writer_thread, args=(stop_event,), daemon=True)
writer_thread.start()

# -------------------- Video capture --------------------
cap = cv2.VideoCapture(video_path, cv2.CAP_FFMPEG)
if not cap.isOpened():
    raise ValueError(f"Error: Could not open video stream {video_path}")

results = {}
frame_nmr = -1
processed_count = 0
last_detections = {}

# -------------------- Helper: drawing --------------------
def draw_detections(frame, detections_dict):
    """Draw vehicle & plate boxes + labels on the frame."""
    for track_id, det in detections_dict.items():
        # vehicle
        x1, y1, x2, y2 = map(int, det['car']['bbox'])
        cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 2)
        cv2.putText(
            frame, f'ID:{track_id}', (x1, max(y1 - 10, 0)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 0), 2
        )
        # plate
        px1, py1, px2, py2 = map(int, det['license_plate']['bbox'])
        cv2.rectangle(frame, (px1, py1), (px2, py2), (0, 0, 255), 2)
        label = f"{det['license_plate']['text']} ({det['license_plate']['text_score']:.2f})"
        cv2.putText(
            frame, label, (px1, max(py1 - 10, 0)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 255), 2
        )
    return frame


# -------------------- Main loop --------------------
print("Starting license plate detection. Press 'q' to quit.")
print(f"Using video source: {video_path}")

try:
    while cap.isOpened() and not should_exit:
        ret, frame = cap.read()
        if not ret:
            print("Warning: Frame grab failed – attempting to reconnect...")
            cap.release()
            for _ in range(5):
                cap = cv2.VideoCapture(video_path, cv2.CAP_FFMPEG)
                if cap.isOpened():
                    print("Reconnected successfully.")
                    break
                print("Reconnection attempt failed, retrying...")
                time.sleep(1)
            else:
                print("Failed to reconnect after several attempts. Exiting.")
                break
            continue

        frame_nmr += 1

        # Optional down‑scale to reduce inference load
        target_width = 1280
        h, w = frame.shape[:2]
        if w > target_width:
            scale = target_width / w
            frame = cv2.resize(
                frame, (target_width, int(h * scale)),
                interpolation=cv2.INTER_AREA
            )

        # Skip frames to save compute
        if frame_nmr % skip_frames != 0:
            display = frame.copy()
            if last_detections:
                display = draw_detections(display, last_detections)
            cv2.imshow("License Plate Detection", display)
            if cv2.waitKey(1) & 0xFF == ord('q'):
                break
            continue

        processed_count += 1
        print(
            f"Processing frame {frame_nmr} (processed: {processed_count})",
            end='\r'
        )

        # ---------------- Vehicle detection + tracking ----------------
        vehicle_results = coco_model.track(
            frame,
            persist=True,
            classes=vehicles,
            verbose=False,
            device=device,
            imgsz=640,
            conf=MIN_VEH_CONF
        )[0]

        results[frame_nmr] = {}
        vehicle_dets = []

        if vehicle_results.boxes.id is not None:
            for box in vehicle_results.boxes:
                x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                conf = float(box.conf[0].cpu().numpy())
                cls = int(box.cls[0].cpu().numpy())
                track_id = int(box.id[0].cpu().numpy())
                if cls in vehicles and conf >= MIN_VEH_CONF:
                    vehicle_dets.append([x1, y1, x2, y2, conf, track_id])

        # ---------------- Per vehicle: plate detection + OCR ----------------
        frame_timestamp = time.time()
        for xcar1, ycar1, xcar2, ycar2, v_score, track_id in vehicle_dets:
            xcar1_i, ycar1_i = int(xcar1), int(ycar1)
            xcar2_i, ycar2_i = int(xcar2), int(ycar2)

            vehicle_crop = frame[ycar1_i:ycar2_i, xcar1_i:xcar2_i]
            if vehicle_crop.size == 0:
                continue

            # Plate detection on the crop
            lp_res = license_plate_detector(
                vehicle_crop,
                verbose=False,
                device=device,
                imgsz=320,
                conf=MIN_LP_CONF
            )[0]

            if not lp_res.boxes:
                continue

            for lp in lp_res.boxes.data.tolist():
                x1, y1, x2, y2, lp_score, cls_id = lp
                if lp_score < MIN_LP_CONF:
                    continue

                abs_x1 = int(x1) + xcar1_i
                abs_y1 = int(y1) + ycar1_i
                abs_x2 = int(x2) + xcar1_i
                abs_y2 = int(y2) + ycar1_i

                lp_crop = frame[abs_y1:abs_y2, abs_x1:abs_x2]
                if lp_crop.size == 0:
                    continue

                plate_text, plate_score = read_license_plate(lp_crop)
                if plate_text is None or plate_score < MIN_OCR_CONF:
                    continue

                norm_text = plate_text.upper().replace(" ", "")

                # ----- per‑track de‑dup (avoid OCR spam while same car is visible) -----
                if norm_text in plate_seen_per_track[track_id]:
                    continue
                plate_seen_per_track[track_id].add(norm_text)

                # ----- time‑based global de‑dup -----
                last_time = last_logged_plates.get(norm_text, 0)
                if frame_timestamp - last_time < PLATE_COOLDOWN_SEC:
                    # still in cooldown – skip writing this occurrence
                    pass
                else:
                    # allowed to log
                    last_logged_plates[norm_text] = frame_timestamp
                    detect_queue.put({
                        'timestamp': frame_timestamp,
                        'frame_number': frame_nmr,
                        'track_id': track_id,
                        'vehicle_bbox': [xcar1, ycar1, xcar2, ycar2],
                        'vehicle_confidence': v_score,
                        'plate_bbox': [abs_x1, abs_y1, abs_x2, abs_y2],
                        'plate_detection_confidence': float(lp_score),
                        'ocr_text': plate_text,
                        'ocr_confidence': float(plate_score),
                        'normalized_text': norm_text
                    })

                # store for results (optional) and for live view
                results[frame_nmr][track_id] = {
                    'car': {'bbox': [xcar1, ycar1, xcar2, ycar2]},
                    'license_plate': {
                        'bbox': [abs_x1, abs_y1, abs_x2, abs_y2],
                        'text': plate_text,
                        'bbox_score': float(lp_score),
                        'text_score': float(plate_score)
                    }
                }
                last_detections[track_id] = results[frame_nmr][track_id]

        # ---------------- Display frame ----------------
        display = frame.copy()
        if last_detections:
            display = draw_detections(display, last_detections)
        cv2.imshow("License Plate Detection", display)
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

except Exception as e:
    print(f"\nError during processing: {str(e)}")
    raise
finally:
    # tell writer thread to exit and wait for it
    stop_event.set()
    writer_thread.join(timeout=2)
    cap.release()
    cv2.destroyAllWindows()
    print(f"\nProcessing complete. Frames processed: {processed_count}")
    print(f"Total unique plates logged (with cooldown): {len(last_logged_plates)}")