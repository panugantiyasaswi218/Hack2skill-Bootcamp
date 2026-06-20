# AeroGrow: Space-Habitats Aeroponics & CV Dashboard

AeroGrow is a smart, high-tech telemetry and computer vision monitoring system designed for advanced zero-gravity aeroponic crop chambers. This dashboard helps orbital agriculturalists track chamber health, run automated nutrient burst systems, and monitor crop roots using a simulated YOLOv8 computer vision detection overlay.

---

## 🚀 How to Run the Dashboard

Because this project is built entirely on vanilla web technology (HTML5, CSS3, and JavaScript), it runs directly in any modern browser without needing to install complex dependencies or configure a server environment.

### Method 1: Direct File Open (Recommended & Easiest)
1. Locate the project folder at:
   `C:\Users\PANUGANTI\.gemini\antigravity\scratch\aerogrow`
2. Double-click the **`index.html`** file, or drag and drop it into your favorite web browser (Chrome, Edge, Firefox, Safari).

### Method 2: Launch a Local Server
If you're using VS Code or another developer environment and want to run it via a local development server:
- **VS Code Live Server**: Install the *Live Server* extension, open the project folder, and click the **Go Live** button at the bottom-right corner.
- **Python Local Server**: Open a terminal in the project directory and run:
  ```bash
  python -m http.server 8000
  ```
  Then open your browser and navigate to `http://localhost:8000`.

---

## 🛠️ Interface Tour & Features

Once launched, you will see a detailed futuristic Space-OS HUD interface containing:

### 1. Zero-G Suspension Chamber (Center Panel)
- **Swaying Root Physics**: Roots float in suspension in the center of the viewport, responding with micro-sways to virtual drafts caused by fan circulation.
- **YOLOv8x-Aero CV Overlay**: Emulates live computer vision scanning. Green bounding boxes tag `Healthy Root Apex` coordinates. As the plant loses hydration, amber boxes identify `Dehydrated Zones`. If left unhydrated for too long, red blinking boxes tag `Root Rot Anomaly` points.
- **Nutrient Mist Spray FX**: Dynamic particle physics. Spraying mist generates mist clouds traveling from the nozzle vents to coat the root system, coating roots in tiny blue `Nutrient Droplets`.

### 2. Chamber Telemetry (Left Panel)
- **Active Bio-Domes**: Switch between **Dome Alpha** (Lettuce), **Dome Beta** (Potato), and **Dome Gamma** (Cosmic Basil).
  - *Tip*: Switch to **Dome Gamma** to see the system start in a dehydrated state, immediately triggering warnings and YOLO CV alerts!
- **Real-Time Vitals**: Interactive gauges for Root Hydration, Humidity, Temperature, pH, and EC. Telemetry naturally decays over time and updates rapidly when misting.

### 3. Intelligent Controls (Center Panel Bottom)
- **Auto CV Misting**: Toggles intelligent misting. When active, it automatically fires the nutrient mist nozzles the moment YOLO registers a `Dehydrated Zone`.
- **Manual Nutrient Burst**: Triggers a high-pressure 3.5s micro-mist spray manually.
- **UV-C Sterilizer**: Toggle sterilizer grid to kill mold. Updates integrity logs.
- **Fan Circulation Slider**: Alters aerodynamic suspension stability. Bumping the speed to 100% increases root swaying speed and drift distance. Turning it off drops root drift to static state.

### 4. Anomaly Logs & Diagnostics (Right Panel)
- **Object Classification Counter**: Tracks real-time CV counts.
- **Diagnostic Events Log**: A scrolling developer console logging warnings, bursts, and system state alerts.
- **Suspension Drift Chart**: Custom canvas-based real-time line chart tracking displacement (in cm). If fan speed is too high, it charts critical drift warnings.
- **Integrity Checklist**: Shows active diagnostic flags.
