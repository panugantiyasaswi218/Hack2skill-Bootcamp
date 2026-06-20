/* =========================================================
   AEROGROW: CORE STATE MACHINE, PHYSICS & CV LOGIC
   ========================================================= */

// --- STATE MANAGEMENT ---
let currentDome = 'alpha';
let isSpraying = false;
let sprayTimer = 0;
let mistReserve = 94.2;
let autoMisting = true;
let uvEnabled = false;
let fanSpeed = 50;

// Dome Specifications
const DOMES = {
  alpha: {
    name: "Dome Alpha",
    crop: "Butterhead Lettuce",
    decayRate: 0.7, // Hydration lost per second
    rootColor: 'rgba(235, 230, 220, 0.85)',
    leafColor: '#26de81',
    rootDensity: 12,
    baseTemp: 20.5,
    basePh: 5.82,
    baseEc: 1.8,
    baseHumidity: 98.4,
    hydration: 87,
    humidity: 98.4,
    temp: 20.5,
    ph: 5.82,
    ec: 1.8
  },
  beta: {
    name: "Dome Beta",
    crop: "Solanum Tuberosum",
    decayRate: 0.4,
    rootColor: 'rgba(210, 180, 140, 0.85)',
    leafColor: '#20bf6b',
    rootDensity: 18,
    baseTemp: 19.8,
    basePh: 6.05,
    baseEc: 2.1,
    baseHumidity: 95.1,
    hydration: 91,
    humidity: 95.1,
    temp: 19.8,
    ph: 6.05,
    ec: 2.1
  },
  gamma: {
    name: "Dome Gamma",
    crop: "Cosmic Sweet Basil",
    decayRate: 1.6, // Fast decay to trigger alerts
    rootColor: 'rgba(245, 245, 220, 0.85)',
    leafColor: '#a55eea', // purple space basil!
    rootDensity: 9,
    baseTemp: 22.3,
    basePh: 5.61,
    baseEc: 1.5,
    baseHumidity: 91.5,
    hydration: 52, // Starts in warning state!
    humidity: 91.5,
    temp: 22.3,
    ph: 5.61,
    ec: 1.5
  }
};

// Physics/Simulation constants
const canvas = document.getElementById('chamber-canvas');
const ctx = canvas.getContext('2d');
const driftCanvas = document.getElementById('drift-chart');
const driftCtx = driftCanvas.getContext('2d');

let time = 0;
let roots = [];
let particles = [];
let driftHistory = Array(40).fill(1.1);

// Initialize Root Geometry
function initRoots() {
  const density = DOMES[currentDome].rootDensity;
  roots = [];
  
  // Seed pod center point
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2 - 30;

  for (let i = 0; i < density; i++) {
    // Generate branches growing in zero-g radiating in spherical layout
    const angle = (Math.PI * 0.9) + (i / density) * (Math.PI * 1.2); // grow downwards/outwards
    const length = 80 + Math.random() * 80;
    
    // Sub-segments for Bezier swaying
    const segments = [];
    let px = centerX;
    let py = centerY;
    const steps = 4;
    
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const segLength = length / steps;
      const segAngle = angle + (Math.random() - 0.5) * 0.4;
      
      const targetX = px + Math.cos(segAngle) * segLength;
      const targetY = py + Math.sin(segAngle) * segLength;
      
      segments.push({
        x: targetX - centerX,
        y: targetY - centerY,
        baseAngle: segAngle,
        length: segLength,
        flex: 0.1 + Math.random() * 0.2
      });
      
      px = targetX;
      py = targetY;
    }

    roots.push({
      angle: angle,
      segments: segments,
      rotZone: Math.random() < 0.25 // 25% chance this branch is prone to rot/drying
    });
  }
}

// --- TELEMETRY DECAY LOOP ---
function updateTelemetry(dt) {
  const state = DOMES[currentDome];
  
  // Hydration decreases
  if (!isSpraying) {
    state.hydration = Math.max(0, state.hydration - state.decayRate * dt);
    // Humidity slowly settles to ambient chamber levels
    state.humidity = Math.max(82, state.humidity - 0.2 * dt);
  } else {
    // Hydration increases quickly when mist is active
    state.hydration = Math.min(100, state.hydration + 8.5 * dt);
    state.humidity = Math.min(100, state.humidity + 12.0 * dt);
  }

  // UV-C sterilization effect on EC and pH
  if (uvEnabled) {
    state.ph = state.basePh + Math.sin(time * 0.05) * 0.05 + 0.1; // minor shift
  } else {
    state.ph = state.basePh + Math.sin(time * 0.05) * 0.05;
  }
  
  // Temperature fluctuates naturally based on fan cooling speed
  const fanCooling = (fanSpeed - 50) * 0.02;
  state.temp = state.baseTemp - fanCooling + Math.sin(time * 0.02) * 0.1;

  // EC drifts slightly
  state.ec = state.baseEc + Math.sin(time * 0.01) * 0.03;

  // Trigger auto misting if enabled and hydration is low
  if (autoMisting && state.hydration < 70 && !isSpraying && mistReserve > 0) {
    triggerMistBurst(true);
  }

  // Decapitalize mist reserve
  if (isSpraying) {
    mistReserve = Math.max(0, mistReserve - 0.15 * dt);
  }

  // Update UI Elements
  document.getElementById('val-hydration').textContent = Math.round(state.hydration) + '%';
  document.getElementById('fill-hydration').style.width = state.hydration + '%';
  
  document.getElementById('val-humidity').textContent = state.humidity.toFixed(1) + '%';
  document.getElementById('fill-humidity').style.width = state.humidity + '%';

  document.getElementById('val-temp').textContent = state.temp.toFixed(1) + '°C';
  // scale temp fill to a range (15 to 30)
  const tempPercent = Math.max(0, Math.min(100, ((state.temp - 15) / 15) * 100));
  document.getElementById('fill-temp').style.width = tempPercent + '%';

  document.getElementById('val-ph').textContent = state.ph.toFixed(2);
  const phPercent = Math.max(0, Math.min(100, ((state.ph - 5) / 2) * 100));
  document.getElementById('fill-ph').style.width = phPercent + '%';

  document.getElementById('val-ec').textContent = state.ec.toFixed(2) + ' mS/cm';
  const ecPercent = Math.max(0, Math.min(100, ((state.ec - 1) / 2) * 100));
  document.getElementById('fill-ec').style.width = ecPercent + '%';

  document.getElementById('mist-reserve-val').textContent = mistReserve.toFixed(1) + '%';

  // Toggle card alerts based on thresholds
  toggleCardWarning('card-hydration', state.hydration < 70, state.hydration < 60);
  toggleCardWarning('card-humidity', state.humidity < 92, state.humidity < 90);
  toggleCardWarning('card-temp', state.temp < 18 || state.temp > 24, state.temp < 16 || state.temp > 26);
  toggleCardWarning('card-ph', state.ph < 5.4 || state.ph > 6.4, state.ph < 5.1 || state.ph > 6.7);
}

function toggleCardWarning(cardId, warn, danger) {
  const card = document.getElementById(cardId);
  if (danger) {
    card.classList.add('danger-state');
    card.classList.remove('warning-state');
  } else if (warn) {
    card.classList.add('warning-state');
    card.classList.remove('danger-state');
  } else {
    card.classList.remove('warning-state');
    card.classList.remove('danger-state');
  }
}

// --- LOGGING ENGINE ---
function addLog(message, type = 'system') {
  const consoleEl = document.getElementById('log-console');
  const now = new Date();
  const timeStr = `[${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}]`;
  
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.innerHTML = `<span class="log-time">${timeStr}</span> ${message}`;
  
  consoleEl.appendChild(entry);
  consoleEl.scrollTop = consoleEl.scrollHeight;

  // Cap logs at 30 entries
  while (consoleEl.children.length > 30) {
    consoleEl.removeChild(consoleEl.firstChild);
  }
}

// --- NUTRIENT BURST CONTROL ---
function triggerMistBurst(isAuto = false) {
  if (mistReserve <= 0) {
    addLog("WARNING: Nutrient reserve empty! Cannot burst mist.", "error");
    return;
  }
  if (isSpraying) return;

  isSpraying = true;
  sprayTimer = 3.5; // 3.5 seconds spray duration

  // Trigger HTML overlay animation
  const mistOverlay = document.getElementById('mist-overlay-element');
  mistOverlay.classList.add('spraying');

  // Spawn mist particles
  const numParticles = 80;
  for (let i = 0; i < numParticles; i++) {
    const fromLeft = Math.random() < 0.5;
    particles.push({
      x: fromLeft ? -10 : canvas.width + 10,
      y: Math.random() * canvas.height,
      vx: fromLeft ? (4 + Math.random() * 6) : -(4 + Math.random() * 6),
      vy: (Math.random() - 0.5) * 3,
      size: 1.5 + Math.random() * 3,
      alpha: 1.0,
      decay: 0.015 + Math.random() * 0.02
    });
  }

  addLog(`${isAuto ? 'AUTO' : 'MANUAL'} Nutrient Burst initiated (${sprayTimer}s burst)`, "success");

  setTimeout(() => {
    isSpraying = false;
    mistOverlay.classList.remove('spraying');
    addLog("Nutrient burst cycle completed.", "system");
  }, sprayTimer * 1000);
}

// --- CANVAS SIMULATION RENDERER ---
function drawChamber() {
  // Clear canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Background zero-g chamber frame details
  ctx.strokeStyle = 'rgba(0, 242, 254, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2 - 30, 180, 0, Math.PI * 2);
  ctx.stroke();

  // Draw seed pod (crop holder floating in center)
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2 - 30;

  // Micro-current sway factor based on fan speed
  const swaySpeed = 0.02 + (fanSpeed * 0.0006);
  const swayAmp = 0.05 + (fanSpeed * 0.001);
  const driftX = Math.sin(time * swaySpeed) * (5 + fanSpeed * 0.15);
  const driftY = Math.cos(time * swaySpeed * 0.7) * (3 + fanSpeed * 0.1);

  // Update drift graph tracking
  const currentDriftCm = Math.sqrt(driftX * driftX + driftY * driftY) * 0.15;
  driftHistory.push(currentDriftCm);
  driftHistory.shift();

  // Draw floating pod shell
  ctx.fillStyle = '#1e272e';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(centerX + driftX, centerY + driftY, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pod core glowing sensor ring
  ctx.strokeStyle = uvEnabled ? 'rgba(161, 140, 209, 0.8)' : 'rgba(0, 242, 254, 0.5)';
  ctx.shadowColor = uvEnabled ? '#a18cd1' : '#00f2fe';
  ctx.shadowBlur = 8;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(centerX + driftX, centerY + driftY, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0; // reset glow

  // Draw leaves growing upward
  ctx.fillStyle = DOMES[currentDome].leafColor;
  ctx.beginPath();
  // Simple futuristic leaf geometry
  // Leaf 1
  ctx.ellipse(centerX + driftX - 8, centerY + driftY - 26, 12, 18, -Math.PI/6, 0, Math.PI * 2);
  // Leaf 2
  ctx.ellipse(centerX + driftX + 8, centerY + driftY - 26, 12, 18, Math.PI/6, 0, Math.PI * 2);
  // Leaf 3 (center)
  ctx.ellipse(centerX + driftX, centerY + driftY - 32, 10, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Draw roots
  const state = DOMES[currentDome];
  const isDehydrated = state.hydration < 70;
  const isRotting = state.hydration < 45;
  
  ctx.shadowBlur = 0;

  // CV detection box lists
  const detectionBoxes = [];

  roots.forEach((root, rIdx) => {
    ctx.beginPath();
    ctx.moveTo(centerX + driftX, centerY + driftY);
    
    let lastX = centerX + driftX;
    let lastY = centerY + driftY;

    root.segments.forEach((seg, sIdx) => {
      // Dynamic sway based on micro-current wave and segment index (further sways more)
      const flexFactor = seg.flex * (sIdx + 1);
      const swayOffset = Math.sin(time * swaySpeed + rIdx * 0.5 + sIdx * 0.8) * flexFactor * (fanSpeed * 0.15);
      
      const targetAngle = seg.baseAngle + (swayOffset * 0.05);
      const nextX = lastX + Math.cos(targetAngle) * seg.length;
      const nextY = lastY + Math.sin(targetAngle) * seg.length;

      // Color gradation of root segments: root rot causes brownish/darker colors at extremities
      let strokeColor = DOMES[currentDome].rootColor;
      if (isRotting && root.rotZone && sIdx > 1) {
        strokeColor = 'rgba(120, 85, 40, 0.9)'; // Dark rotting brown
      } else if (isDehydrated && sIdx > 2) {
        strokeColor = 'rgba(180, 175, 160, 0.7)'; // dry gray-brown
      }

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(1, 4 - sIdx * 0.8);
      
      ctx.lineTo(nextX, nextY);
      ctx.stroke();

      lastX = nextX;
      lastY = nextY;

      // Store positions for YOLO bounding box simulation
      // Healthy Apex: Draw on root tips of healthy branches
      if (sIdx === 3 && !isRotting && !isDehydrated && rIdx % 3 === 0) {
        detectionBoxes.push({
          type: 'healthy',
          label: 'Healthy Root Apex',
          confidence: 0.94 + (Math.sin(time * 0.1 + rIdx) * 0.03),
          x: lastX - 12,
          y: lastY - 12,
          w: 24,
          h: 24
        });
      }

      // Root Rot: Draw on rotting zones
      if (isRotting && root.rotZone && sIdx === 3) {
        detectionBoxes.push({
          type: 'rot',
          label: 'Root Rot Anomaly',
          confidence: 0.92 + (Math.sin(time * 0.2 + rIdx) * 0.05),
          x: lastX - 18,
          y: lastY - 18,
          w: 36,
          h: 36
        });
      }

      // Dehydration Areas
      if (isDehydrated && !isRotting && root.rotZone && sIdx === 2) {
        detectionBoxes.push({
          type: 'dehydration',
          label: 'Dehydrated Zone',
          confidence: 0.81 + (Math.sin(time * 0.1 + rIdx) * 0.06),
          x: lastX - 16,
          y: lastY - 16,
          w: 32,
          h: 32
        });
      }
    });
  });

  // Draw Spray Mist Particles
  drawParticles();

  // Draw Wet Droplets on roots during/after spraying
  if (state.hydration > 75) {
    const numDroplets = Math.floor(state.hydration / 12);
    ctx.fillStyle = 'rgba(0, 242, 254, 0.8)';
    for (let d = 0; d < numDroplets; d++) {
      const rootItem = roots[d % roots.length];
      const segItem = rootItem.segments[Math.floor(d / roots.length) % 4];
      // calculate approximate node position
      const swayOffset = Math.sin(time * swaySpeed + d) * segItem.flex * (fanSpeed * 0.15);
      const angle = segItem.baseAngle + (swayOffset * 0.05);
      // center offset
      const rx = centerX + driftX + Math.cos(angle) * (segItem.length * 2);
      const ry = centerY + driftY + Math.sin(angle) * (segItem.length * 2);
      
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // YOLO tags for droplets (limited to 3 on screen to avoid clutter)
      if (d < 3) {
        detectionBoxes.push({
          type: 'droplet',
          label: 'Nutrient Droplet',
          confidence: 0.89 + (Math.sin(time * 0.1 + d) * 0.04),
          x: rx - 10,
          y: ry - 10,
          w: 20,
          h: 20
        });
      }
    }
  }

  // --- DRAW YOLO DETECTIONS ---
  drawYOLOOverlays(detectionBoxes);

  // Update real-time counts in the UI
  document.getElementById('count-healthy').textContent = detectionBoxes.filter(b => b.type === 'healthy').length;
  document.getElementById('count-droplets').textContent = state.hydration > 75 ? Math.floor(state.hydration * 0.4) : 0;
  document.getElementById('count-dehydration').textContent = detectionBoxes.filter(b => b.type === 'dehydration').length;
  document.getElementById('count-rot').textContent = detectionBoxes.filter(b => b.type === 'rot').length;

  // Handle system state color status indicators
  const statusIndicator = document.getElementById('sys-status-indicator');
  const statusText = document.getElementById('sys-status-text');
  
  if (isRotting) {
    statusIndicator.className = 'status-indicator danger';
    statusText.textContent = 'CRITICAL ANOMALY: ROOT ROT';
  } else if (isDehydrated) {
    statusIndicator.className = 'status-indicator warning';
    statusText.textContent = 'ALERT: DEHYDRATION DETECTED';
  } else {
    statusIndicator.className = 'status-indicator online';
    statusText.textContent = 'SYSTEM ACTIVE';
  }
}

// Render Mist Particles
function drawParticles() {
  particles.forEach((p, idx) => {
    p.x += p.vx;
    p.y += p.vy;
    p.alpha -= p.decay;

    if (p.alpha <= 0) {
      particles.splice(idx, 1);
      return;
    }

    ctx.fillStyle = `rgba(0, 242, 254, ${p.alpha * 0.6})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Draw bounding boxes like a real-time YOLO model
function drawYOLOOverlays(boxes) {
  boxes.forEach(box => {
    // Select styling based on classification type
    let color = 'rgba(0, 255, 135, 0.7)'; // Green
    let textColor = '#00ff87';
    let lineDash = [];

    if (box.type === 'rot') {
      color = `rgba(255, 8, 68, ${0.6 + Math.sin(time * 0.3) * 0.3})`; // Pulses red
      textColor = '#ff0844';
    } else if (box.type === 'dehydration') {
      color = 'rgba(255, 179, 0, 0.7)'; // Orange
      textColor = '#ffb300';
      lineDash = [2, 2];
    } else if (box.type === 'droplet') {
      color = 'rgba(0, 242, 254, 0.6)'; // Cyan
      textColor = '#00f2fe';
    }

    // Drawing Bounding Box
    ctx.strokeStyle = color;
    ctx.lineWidth = box.type === 'rot' ? 2 : 1.5;
    ctx.setLineDash(lineDash);
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.setLineDash([]); // Reset dash

    // Draw little bounding corners
    ctx.fillStyle = color;
    const size = 3;
    ctx.fillRect(box.x - 1, box.y - 1, size, size); // top-left
    ctx.fillRect(box.x + box.w - size + 1, box.y - 1, size, size); // top-right
    ctx.fillRect(box.x - 1, box.y + box.h - size + 1, size, size); // bottom-left
    ctx.fillRect(box.x + box.w - size + 1, box.y + box.h - size + 1, size, size); // bottom-right

    // Tag text background
    ctx.fillStyle = color;
    ctx.font = '9px "Share Tech Mono"';
    const tagText = `${box.label} ${(box.confidence * 100).toFixed(0)}%`;
    const tagWidth = ctx.measureText(tagText).width + 6;

    ctx.fillRect(box.x - 1, box.y - 12, tagWidth, 12);
    
    // Tag text
    ctx.fillStyle = '#05070f';
    ctx.fillText(tagText, box.x + 2, box.y - 3);
  });
}

// --- DRIFT CHART RENDERING ---
function drawDriftChart() {
  driftCtx.clearRect(0, 0, driftCanvas.width, driftCanvas.height);
  
  // Set dimensions
  const w = driftCanvas.width;
  const h = driftCanvas.height;

  // Draw grid lines
  driftCtx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  driftCtx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    driftCtx.beginPath();
    driftCtx.moveTo(0, (h / 4) * i);
    driftCtx.lineTo(w, (h / 4) * i);
    driftCtx.stroke();
  }

  // Draw drift line
  driftCtx.strokeStyle = '#00f2fe';
  driftCtx.shadowColor = '#00f2fe';
  driftCtx.shadowBlur = 4;
  driftCtx.lineWidth = 2;
  driftCtx.beginPath();

  const stepX = w / (driftHistory.length - 1);
  driftHistory.forEach((drift, idx) => {
    // Map drift values (0.0 to 5.0cm) to canvas height (h down to 10px)
    const yVal = h - ((drift / 5.0) * (h - 10));
    const xVal = idx * stepX;
    
    if (idx === 0) {
      driftCtx.moveTo(xVal, yVal);
    } else {
      driftCtx.lineTo(xVal, yVal);
    }
  });
  driftCtx.stroke();
  
  // Reset shadow
  driftCtx.shadowBlur = 0;

  // Add current value annotation
  const latestDrift = driftHistory[driftHistory.length - 1];
  const driftStatus = document.getElementById('drift-status');
  
  if (latestDrift > 3.0) {
    driftStatus.textContent = `CRITICAL DRIFT (${latestDrift.toFixed(1)}cm)`;
    driftStatus.className = 'val highlight-red';
  } else if (latestDrift > 1.8) {
    driftStatus.textContent = `WARNING DRIFT (${latestDrift.toFixed(1)}cm)`;
    driftStatus.className = 'val highlight-orange';
  } else {
    driftStatus.textContent = `STABLE (${latestDrift.toFixed(1)}cm)`;
    driftStatus.className = 'val highlight-teal';
  }
}

// --- SIMULATION TICK LOOP ---
let lastTime = 0;
function tick(timestamp) {
  if (!lastTime) lastTime = timestamp;
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;
  
  // Frame clock updates
  time++;

  // Update active telemetry
  updateTelemetry(dt);

  // Render chamber
  drawChamber();

  // Render drift graph
  drawDriftChart();

  // Loop request
  requestAnimationFrame(tick);
}

// --- EVENT HANDLERS & INITIALIZATION ---

// Initial setup
window.addEventListener('load', () => {
  // Setup Bio-Dome switching
  const domeButtons = document.querySelectorAll('.dome-btn');
  domeButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      // Find the button (could be clicking sub-elements)
      const targetBtn = e.target.closest('.dome-btn');
      const targetDome = targetBtn.dataset.dome;
      
      // Update UI active class
      domeButtons.forEach(b => b.classList.remove('active'));
      targetBtn.classList.add('active');
      
      // Swap state
      currentDome = targetDome;
      initRoots();
      
      addLog(`Switched console telemetry monitor to ${DOMES[targetDome].name} (${DOMES[targetDome].crop}).`, "system");
      
      // Adjust system checklist for auto misting
      document.getElementById('chk-misting-text').textContent = `Auto-Misting Feed: ${DOMES[targetDome].name}`;
    });
  });

  // Controls Setup
  const btnNutrient = document.getElementById('btn-nutrient-burst');
  btnNutrient.addEventListener('click', () => triggerMistBurst(false));

  const btnEmergency = document.getElementById('btn-emergency-mist');
  btnEmergency.addEventListener('click', () => {
    addLog("EMERGENCY MANUAL SYSTEM INTERVENTION DETECTED.", "error");
    // refills mist reserves and triggers a manual burst
    mistReserve = 100.0;
    triggerMistBurst(false);
  });

  const toggleAuto = document.getElementById('toggle-auto-misting');
  toggleAuto.addEventListener('change', (e) => {
    autoMisting = e.target.checked;
    const statusText = document.getElementById('status-auto-misting');
    statusText.textContent = autoMisting ? 'ACTIVE' : 'OFF';
    statusText.className = autoMisting ? 'control-status' : 'control-status off';
    
    // update checklist icon
    const chkMist = document.getElementById('chk-misting');
    if (autoMisting) {
      chkMist.textContent = '✓';
      chkMist.className = 'chk-icon checked';
    } else {
      chkMist.textContent = '○';
      chkMist.className = 'chk-icon';
    }
    
    addLog(`Automated CV Misting Controller toggled ${autoMisting ? 'ON' : 'OFF'}.`, "system");
  });

  const toggleUv = document.getElementById('toggle-uv');
  toggleUv.addEventListener('change', (e) => {
    uvEnabled = e.target.checked;
    const statusText = document.getElementById('status-uv');
    statusText.textContent = uvEnabled ? 'ACTIVE' : 'OFF';
    statusText.className = uvEnabled ? 'control-status highlight-blue' : 'control-status off';
    
    // update checklist icon
    const chkUv = document.getElementById('chk-uv');
    if (uvEnabled) {
      chkUv.textContent = '✓';
      chkUv.className = 'chk-icon checked';
      addLog("UV-C Sterilization Grid activated in suspension chamber.", "success");
    } else {
      chkUv.textContent = '○';
      chkUv.className = 'chk-icon';
      addLog("UV-C Sterilization Grid deactivated.", "system");
    }
  });

  const sliderFan = document.getElementById('slider-fan');
  sliderFan.addEventListener('input', (e) => {
    fanSpeed = parseInt(e.target.value);
    document.getElementById('fan-speed-val').textContent = fanSpeed + '%';
    
    if (fanSpeed > 80) {
      addLog(`WARNING: High Aerodynamic Chamber flow rate: ${fanSpeed}%. Root drift variance elevated.`, "warn");
    }
  });

  // Start Station clock
  setInterval(() => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} UTC`;
    document.getElementById('station-time').textContent = timeStr;
  }, 1000);

  // Initialize geometries and kickstart simulation loop
  initRoots();
  requestAnimationFrame(tick);
});
