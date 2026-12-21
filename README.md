# SafetyAI: CCTV Safety Gear Monitoring with YOLO

SafetyAI watches your existing CCTV cameras and flags workers on a construction site who are not wearing the required safety gear:

- Hard hat
- Mask
- Safety vest

Cameras are grouped into locations, like folders. Open a location to watch all of its cameras at once, or open one camera full size. When missing gear is seen, the camera, its location and an alert list turn red.

## 🚧 Use Case
Ensuring worker safety is crucial at construction sites. SafetyAI checks every camera continuously, helping supervisors spot missing gear while people are still on site and reduce the risk of accidents.

## Features
- Real-time detection of safety gear on every CCTV camera at once
- Locations (folders) that each hold any number of cameras
- Camera grid per location, an all-cameras wall and a full-size single camera view
- Alert list showing when and where missing gear was seen
- Cameras that drop out are shown as offline and reconnect by themselves
- REST API for integration with other applications

## 📦 Tech Stack
- YOLOv8 (custom-trained weights in `backend/models/best.pt`)
- OpenCV for reading RTSP streams
- Flask backend
- Next.js and React for the control room interface
- Python 3.10+

## Setup Instructions

### 1. Clone the Repository
```
git clone https://github.com/AtharvaDeo101/Safety-Checking-UsingYolo.git
cd Safety-Checking-UsingYolo
```

### 2. Start the Backend
From the project folder, using the virtual environment that has the packages from `backend/requirements.txt`:
```
.\.venv\Scripts\python.exe backend\app.py
```
It runs at http://localhost:5000 and keeps watching every saved camera.

### 3. Start the Frontend
In a separate terminal:
```
cd frontend
npm run dev
```

### 4. Open the Control Room
Go to http://localhost:3000/dashboard.

## Usage
1. **Add location:** create a folder for a place you watch, such as "North gate".
2. **Add camera:** open the location, give the camera a name and paste its RTSP link, for example `rtsp://user:password@192.168.1.20:554/stream1`. Test the link in VLC (Media, Open Network Stream) first.
3. **Watch:** click a camera for the full-size view, or choose **All cameras** to see every camera together.

Locations and cameras are saved in `backend/cameras.json`. That file contains camera logins, so it is kept out of git.

## Status Colours
- **Red:** safety gear missing
- **Green:** people in view, no missing gear
- **Blue:** monitoring, no one in view
- **Yellow:** detector offline, nobody is being checked
- **Grey:** camera offline or connecting

Boxes on the picture are green for gear that is present and red for gear that is missing (for example NO-Hardhat, NO-Mask).

## Tests
```
.\.venv\Scripts\python.exe backend\test_counts.py
.\.venv\Scripts\python.exe backend\test_cameras.py
```
