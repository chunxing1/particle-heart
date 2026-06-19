import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js";

const canvas = document.querySelector("#scene");
const video = document.querySelector("#camera");
const landmarkCanvas = document.querySelector("#landmarks");
const landmarkCtx = landmarkCanvas.getContext("2d");

const cameraToggle = document.querySelector("#cameraToggle");
const resetView = document.querySelector("#resetView");
const themeToggle = document.querySelector("#themeToggle");

const state = {
  cameraActive: false,
  fistLatched: false,
  scale: 1,
  targetScale: 1,
  pulse: 0.6,
  targetPulse: 0.6,
  targetRotX: -0.08,
  targetRotY: 0,
  paletteIndex: 0,
  paletteMix: 1,
  lastHandAt: 0,
  targetBase: null,
  targetName: "sphere",
};

const palettes = [
  [0.955, 0.58, 0.78],
  [0.97, 0.54, 0.82],
  [0.935, 0.5, 0.76],
  [0.985, 0.46, 0.84],
  [0.915, 0.42, 0.8],
  [0.0, 0.36, 0.82],
];

const blushColor = new THREE.Color();
const glazeColor = new THREE.Color();

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05070c, 0.048);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
camera.position.set(0, 0.08, 10.4);

const particleGroup = new THREE.Group();
scene.add(particleGroup);

function createParticleTexture() {
  const size = 96;
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = size;
  textureCanvas.height = size;
  const ctx = textureCanvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.42, "rgba(255,255,255,0.72)");
  gradient.addColorStop(0.78, "rgba(255,255,255,0.18)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function heartPoint(t, scale = 0.18) {
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return { x: x * scale, y: y * scale - 0.1 };
}

function writePoint(array, i, x, y, z) {
  array[i * 3] = x;
  array[i * 3 + 1] = y;
  array[i * 3 + 2] = z;
}

function createSphereTargets(count, radius = 2.35) {
  const targets = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const angle = i * 2.399963229728653;
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const volume = radius * (0.28 + Math.random() ** 0.36 * 0.78);
    const spiral = angle + Math.sin(y * 5.8) * 0.65;
    writePoint(targets, i, Math.cos(spiral) * r * volume, y * volume, Math.sin(spiral) * r * volume);
  }
  return targets;
}

function createHeartTargets(count, variant = "solid") {
  const targets = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    if (variant === "mandala" || variant === "fountain" || variant === "portal") {
      const portion = i / count;
      if (portion < 0.34) {
        const ringIndex = Math.floor(Math.random() * 18);
        const t = Math.random() * Math.PI * 2;
        const radius = 0.42 + ringIndex * 0.105 + Math.sin(t * 14 + ringIndex) * 0.035;
        const petal = variant === "portal" ? Math.sin(t * 18) * 0.18 : Math.sin(t * 28) * 0.11;
        const lifted = variant === "fountain" ? Math.random() ** 3 * 1.6 : 0;
        writePoint(
          targets,
          i,
          Math.cos(t) * (radius + petal),
          -2.24 + lifted * 0.34 + Math.sin(ringIndex * 0.8) * 0.018,
          Math.sin(t) * (radius * 0.38 + petal * 0.18),
        );
        continue;
      }

      if (portion < 0.48) {
        const t = Math.random() * Math.PI * 2;
        const height = Math.random() ** 1.7 * 1.34;
        const spread = (1 - height / 1.34) * (0.16 + Math.random() * 0.34);
        writePoint(
          targets,
          i,
          Math.cos(t) * spread,
          -2.06 + height,
          Math.sin(t) * spread * 0.45,
        );
        continue;
      }

      const t = Math.random() * Math.PI * 2;
      const edge = heartPoint(t, variant === "portal" ? 0.205 : 0.19);
      let fill = 0.74 + Math.random() * 0.3;
      if (variant === "fountain" && Math.random() < 0.24) {
        fill = Math.sqrt(Math.random()) * 0.46;
      }
      const roughEdge = Math.sin(t * 17 + Math.random() * 0.9) * 0.13 + Math.sin(t * 31) * 0.055;
      const scatter = Math.random() ** 5 * (variant === "portal" ? 1.05 : 0.75);
      const x = edge.x * fill + Math.cos(t) * roughEdge + (Math.random() - 0.5) * 0.18 + Math.cos(t) * scatter;
      const y = edge.y * fill + 0.55 + Math.sin(t) * roughEdge + (Math.random() - 0.5) * 0.18 + Math.sin(t) * scatter * 0.62;
      const z = (Math.random() - 0.5) * (variant === "portal" ? 0.8 : 0.58) + Math.sin(t * 3) * 0.18;
      writePoint(targets, i, x, y, z);
      continue;
    }

    const t = Math.random() * Math.PI * 2;
    const wide = variant === "wide" || variant === "double" || variant === "ribbon";
    const edge = heartPoint(t, wide ? 0.2 : 0.18);
    let fill = Math.sqrt(Math.random());
    let z = (Math.random() - 0.5) * 0.95 * (1 - fill * 0.25);

    if (variant === "ring") {
      fill = 0.78 + Math.random() * 0.24;
      z = (Math.random() - 0.5) * 0.36;
    }

    if (variant === "hollow") {
      fill = Math.random() > 0.42 ? 0.74 + Math.random() * 0.28 : Math.sqrt(Math.random()) * 0.34;
      z = (Math.random() - 0.5) * 0.72;
    }

    if (variant === "lace") {
      fill = 0.62 + Math.abs(Math.sin(t * 9)) * 0.38;
      z = Math.sin(t * 5) * 0.28 + (Math.random() - 0.5) * 0.24;
    }

    if (variant === "double") {
      const inner = Math.random() > 0.52;
      fill = inner ? 0.36 + Math.random() * 0.22 : 0.84 + Math.random() * 0.2;
      z = (inner ? -0.42 : 0.36) + (Math.random() - 0.5) * 0.22;
    }

    if (variant === "ribbon") {
      fill = 0.82 + Math.sin(t * 3 + Math.random() * 0.4) * 0.12;
      z = Math.sin(t * 2.1) * 0.72;
    }

    if (variant === "drop") {
      fill = Math.sqrt(Math.random());
      z = (1 - fill) * 1.2 + (Math.random() - 0.5) * 0.26;
    }

    const flare = variant === "burst" ? Math.random() ** 4 * 1.2 : 0;
    const spiral = variant === "spiral" ? Math.sin(fill * 8 + t * 2) * 0.34 : 0;
    const x = edge.x * fill + (Math.random() - 0.5) * 0.12 + Math.cos(t) * flare + Math.cos(t + Math.PI / 2) * spiral;
    const y = edge.y * fill + (Math.random() - 0.5) * 0.12 + Math.sin(t) * flare + Math.sin(t + Math.PI / 2) * spiral * 0.38;
    writePoint(targets, i, x, y, z);
  }
  return targets;
}

const particleCount = 18000;
const positions = new Float32Array(particleCount * 3);
const displayBase = new Float32Array(particleCount * 3);
const seeds = new Float32Array(particleCount);
const colors = new Float32Array(particleCount * 3);
const color = new THREE.Color();

const sphereBase = createSphereTargets(particleCount);
const patternTargets = [
  { name: "mandala-heart", base: createHeartTargets(particleCount, "mandala"), scale: 1.0 },
  { name: "fountain-heart", base: createHeartTargets(particleCount, "fountain"), scale: 1.02 },
  { name: "portal-heart", base: createHeartTargets(particleCount, "portal"), scale: 0.98 },
  { name: "velvet-heart", base: createHeartTargets(particleCount, "solid"), scale: 1.03 },
  { name: "hollow-heart", base: createHeartTargets(particleCount, "hollow"), scale: 1.03 },
  { name: "halo-heart", base: createHeartTargets(particleCount, "ring"), scale: 1.05 },
  { name: "starlit-heart", base: createHeartTargets(particleCount, "burst"), scale: 0.95 },
  { name: "wide-heart", base: createHeartTargets(particleCount, "wide"), scale: 0.98 },
  { name: "lace-heart", base: createHeartTargets(particleCount, "lace"), scale: 1.06 },
  { name: "double-heart", base: createHeartTargets(particleCount, "double"), scale: 1.03 },
  { name: "ribbon-heart", base: createHeartTargets(particleCount, "ribbon"), scale: 1.04 },
  { name: "drop-heart", base: createHeartTargets(particleCount, "drop"), scale: 1.0 },
  { name: "spiral-heart", base: createHeartTargets(particleCount, "spiral"), scale: 1.0 },
];

state.targetBase = sphereBase;
for (let i = 0; i < particleCount; i += 1) {
  displayBase[i * 3] = sphereBase[i * 3];
  displayBase[i * 3 + 1] = sphereBase[i * 3 + 1];
  displayBase[i * 3 + 2] = sphereBase[i * 3 + 2];
  positions[i * 3] = displayBase[i * 3];
  positions[i * 3 + 1] = displayBase[i * 3 + 1];
  positions[i * 3 + 2] = displayBase[i * 3 + 2];
  seeds[i] = Math.random() * 1000;
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

const material = new THREE.PointsMaterial({
  size: 0.052,
  map: createParticleTexture(),
  vertexColors: true,
  transparent: true,
  opacity: 0.95,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const particles = new THREE.Points(geometry, material);
particleGroup.add(particles);

const starCount = 1800;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i += 1) {
  const radius = 7 + Math.random() * 8;
  const angle = Math.random() * Math.PI * 2;
  writePoint(starPositions, i, Math.cos(angle) * radius, (Math.random() - 0.5) * 8, Math.sin(angle) * radius - 2);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
const starMaterial = new THREE.PointsMaterial({
  color: 0xffc7dd,
  size: 0.025,
  map: createParticleTexture(),
  transparent: true,
  opacity: 0.35,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const stars = new THREE.Points(starGeometry, starMaterial);
scene.add(stars);

scene.add(new THREE.AmbientLight(0xffe1ee, 0.52));
const keyLight = new THREE.PointLight(0xffb8d0, 24, 18);
keyLight.position.set(3, 4, 5);
scene.add(keyLight);
const fillLight = new THREE.PointLight(0xffd6e6, 18, 18);
fillLight.position.set(-4, -1, 4);
scene.add(fillLight);

let handDetector;
let mediaCamera;

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  landmarkCanvas.width = Math.max(1, landmarkCanvas.clientWidth);
  landmarkCanvas.height = Math.max(1, landmarkCanvas.clientHeight);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function fingerExtended(landmarks, tip, pip) {
  return landmarks[tip].y < landmarks[pip].y;
}

function classifyHand(landmarks) {
  const openFingers = [8, 12, 16, 20].filter((tip) => fingerExtended(landmarks, tip, tip - 2)).length;
  const centerX = landmarks.reduce((sum, point) => sum + point.x, 0) / landmarks.length;
  const centerY = landmarks.reduce((sum, point) => sum + point.y, 0) / landmarks.length;
  const pinch = distance(landmarks[4], landmarks[8]);

  if (openFingers <= 1) {
    return { type: "fist", x: centerX, y: centerY };
  }

  if (openFingers >= 4 && pinch > 0.08) {
    return { type: "open", x: centerX, y: centerY };
  }

  return { type: "idle", x: centerX, y: centerY };
}

function chooseRomanticPattern() {
  const previous = state.targetName;
  let next = patternTargets[Math.floor(Math.random() * patternTargets.length)];
  if (patternTargets.length > 1) {
    while (next.name === previous) {
      next = patternTargets[Math.floor(Math.random() * patternTargets.length)];
    }
  }
  state.targetBase = next.base;
  state.targetName = next.name;
  state.targetScale = next.scale;
  state.targetPulse = 1.18 + Math.random() * 0.42;
  state.paletteIndex = Math.floor(Math.random() * palettes.length);
  state.paletteMix = 0;
}

function returnToSphere(scale = 1) {
  state.targetBase = sphereBase;
  state.targetName = "sphere";
  state.targetScale = scale;
  state.targetPulse = scale > 1 ? 1.08 : 0.62;
}

function handleHands(results) {
  landmarkCtx.clearRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
  const landmarks = results.multiHandLandmarks?.[0];

  if (!landmarks) {
    if (performance.now() - state.lastHandAt > 650) {
      state.fistLatched = false;
      returnToSphere(1);
    }
    return;
  }

  const gesture = classifyHand(landmarks);
  state.lastHandAt = performance.now();
  state.targetRotY = THREE.MathUtils.clamp((0.5 - gesture.x) * 1.65, -1.15, 1.15);
  state.targetRotX = THREE.MathUtils.clamp((gesture.y - 0.5) * 0.9 - 0.05, -0.55, 0.5);

  if (gesture.type === "fist") {
    if (!state.fistLatched) {
      chooseRomanticPattern();
      state.fistLatched = true;
    }
    return;
  }

  state.fistLatched = false;
  if (gesture.type === "open") {
    returnToSphere(1.38);
  } else {
    returnToSphere(1);
  }
}

async function setupCamera() {
  if (!window.Hands || !window.Camera) {
    return;
  }

  handDetector = new window.Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });
  handDetector.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.72,
    minTrackingConfidence: 0.62,
  });
  handDetector.onResults(handleHands);

  mediaCamera = new window.Camera(video, {
    onFrame: async () => {
      if (handDetector && state.cameraActive) {
        await handDetector.send({ image: video });
      }
    },
    width: 640,
    height: 480,
  });
}

async function startCamera() {
  try {
    if (!mediaCamera) {
      await setupCamera();
    }
    state.cameraActive = true;
    await mediaCamera?.start();
  } catch (error) {
    state.cameraActive = false;
    console.error(error);
  }
}

function stopCamera() {
  const stream = video.srcObject;
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
  }
  state.cameraActive = false;
}

function resetScene() {
  state.fistLatched = false;
  state.paletteIndex = 0;
  state.paletteMix = 0;
  state.targetRotX = -0.08;
  state.targetRotY = 0;
  returnToSphere(1);
}

function animateParticles(t, breath) {
  const target = state.targetBase;
  const palette = palettes[state.paletteIndex];
  state.paletteMix = THREE.MathUtils.lerp(state.paletteMix, 1, 0.035);

  for (let i = 0; i < particleCount; i += 1) {
    const seed = seeds[i];
    const targetX = target[i * 3];
    const targetY = target[i * 3 + 1];
    const targetZ = target[i * 3 + 2];

    displayBase[i * 3] = THREE.MathUtils.lerp(displayBase[i * 3], targetX, 0.045);
    displayBase[i * 3 + 1] = THREE.MathUtils.lerp(displayBase[i * 3 + 1], targetY, 0.045);
    displayBase[i * 3 + 2] = THREE.MathUtils.lerp(displayBase[i * 3 + 2], targetZ, 0.045);

    const isSphere = state.targetName === "sphere";
    const drift = isSphere ? 0.028 : 0.018;
    const twist = isSphere ? Math.sin(t * 0.58 + displayBase[i * 3 + 1] * 1.4) * 0.08 : 0;
    const cos = Math.cos(twist);
    const sin = Math.sin(twist);
    const x = displayBase[i * 3] * cos - displayBase[i * 3 + 2] * sin;
    const z = displayBase[i * 3] * sin + displayBase[i * 3 + 2] * cos;
    const localBreath = 1 + (breath - 0.5) * (isSphere ? 0.08 : 0.045) + Math.sin(seed + t) * 0.006;

    positions[i * 3] = x * localBreath + Math.sin(t * 1.8 + seed) * drift;
    positions[i * 3 + 1] = displayBase[i * 3 + 1] * localBreath + Math.cos(t * 1.4 + seed) * drift;
    positions[i * 3 + 2] = z * localBreath + Math.sin(t * 1.2 + seed * 0.7) * drift;

    const shade = (Math.sin(seed * 0.73 + t * 0.45) + 1) * 0.5;
    const blush = (Math.sin(seed * 0.19 + displayBase[i * 3 + 1] * 1.4 + t * 0.32) + 1) * 0.5;
    const verticalPink = THREE.MathUtils.clamp((displayBase[i * 3 + 1] + 2.4) / 4.8, 0, 1);
    const heartBlush = isSphere
      ? 0.52 + blush * 0.24 + verticalPink * 0.14 + breath * 0.1
      : 0.78 + blush * 0.18 + verticalPink * 0.08 + breath * 0.08;
    const hue = palette[0] + Math.sin(seed * 0.13) * 0.012 + shade * 0.016;
    const saturation = palette[1] + blush * 0.1 - shade * 0.045;
    const lightness = palette[2] * (0.94 + breath * 0.08) + Math.sin(seed + t * 2.0) * 0.022;
    color.setHSL(hue, THREE.MathUtils.clamp(saturation, 0.34, 0.72), THREE.MathUtils.clamp(lightness, 0.58, 0.88));
    blushColor.setHSL(0.965 + blush * 0.026, 0.62 + blush * 0.16, 0.68 + breath * 0.12);
    glazeColor.setHSL(0.925 + shade * 0.06, 0.38 + blush * 0.14, 0.82 + breath * 0.04);
    color.lerp(blushColor, THREE.MathUtils.clamp(heartBlush, 0, 0.98));
    color.lerp(glazeColor, isSphere ? 0.12 + blush * 0.1 : 0.16 + blush * 0.16);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.color.needsUpdate = true;
}

function animate(time = 0) {
  requestAnimationFrame(animate);
  const t = time * 0.001;
  const breath = (Math.sin(t * (1.05 + state.pulse * 0.2)) + 1) * 0.5;

  state.scale = THREE.MathUtils.lerp(state.scale, state.targetScale, 0.07);
  state.pulse = THREE.MathUtils.lerp(state.pulse, state.targetPulse, 0.055);
  particleGroup.rotation.x = THREE.MathUtils.lerp(particleGroup.rotation.x, state.targetRotX, 0.065);
  particleGroup.rotation.y = THREE.MathUtils.lerp(
    particleGroup.rotation.y,
    state.targetRotY + (state.targetName === "sphere" ? t * 0.08 : Math.sin(t * 0.45) * 0.04),
    0.065,
  );
  particleGroup.scale.setScalar(state.scale * (1 + (breath - 0.5) * 0.08));
  material.size = 0.044 + breath * 0.026 + (state.targetName === "sphere" ? 0 : 0.018);
  material.opacity = 0.76 + breath * 0.22;

  stars.rotation.y = t * 0.012;
  starMaterial.opacity = 0.18 + breath * 0.16;
  animateParticles(t, breath);

  keyLight.intensity = 17 + state.pulse * 6 + breath * 7;
  fillLight.intensity = 14 + state.scale * 4 + breath * 5;
  renderer.render(scene, camera);
}

window.addEventListener("resize", resize);
window.addEventListener("pointermove", (event) => {
  if (state.cameraActive && performance.now() - state.lastHandAt < 1200) {
    return;
  }
  state.targetRotY = (event.clientX / window.innerWidth - 0.5) * 1.1;
  state.targetRotX = (event.clientY / window.innerHeight - 0.5) * 0.55 - 0.08;
});
window.addEventListener("wheel", (event) => {
  if (event.deltaY < 0) {
    returnToSphere(1.38);
  } else {
    returnToSphere(1);
  }
});

cameraToggle?.addEventListener("click", () => {
  if (state.cameraActive) {
    stopCamera();
  } else {
    startCamera();
  }
});
resetView?.addEventListener("click", resetScene);
themeToggle?.addEventListener("click", chooseRomanticPattern);

resize();
animate();
startCamera();
