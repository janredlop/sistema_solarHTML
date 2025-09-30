import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.158.0/examples/jsm/controls/OrbitControls.js";

const STORAGE_KEYS = {
  planets: "solar-planets",
  formula: "solar-formula"
};

const G = 6.6743e-11; // Constante gravitatoria universal
const SUN_MASS = 1.9885e30; // Masa del Sol en kg
const distanceScale = 1 / 5000000; // Para adaptar distancias a la escena
const secondsPerRealSecond = 3600; // 1 segundo real = 1 hora simulada

const basePlanetData = [
  {
    name: "Mercurio",
    mass: 3.3011e23,
    distanceKm: 57910000,
    radius: 0.5,
    color: 0xb1a6a4,
    inclination: 2
  },
  {
    name: "Venus",
    mass: 4.8675e24,
    distanceKm: 108210000,
    radius: 0.9,
    color: 0xf5c16c,
    inclination: 3.4
  },
  {
    name: "Tierra",
    mass: 5.97237e24,
    distanceKm: 149598023,
    radius: 1,
    color: 0x6aa8ff,
    inclination: 0
  },
  {
    name: "Marte",
    mass: 6.4171e23,
    distanceKm: 227939200,
    radius: 0.7,
    color: 0xff7852,
    inclination: 1.85
  },
  {
    name: "Júpiter",
    mass: 1.8982e27,
    distanceKm: 778570000,
    radius: 2.4,
    color: 0xd5a88e,
    inclination: 1.3
  },
  {
    name: "Saturno",
    mass: 5.6834e26,
    distanceKm: 1433530000,
    radius: 2.1,
    color: 0xe0c690,
    inclination: 2.5
  },
  {
    name: "Urano",
    mass: 8.6810e25,
    distanceKm: 2870972000,
    radius: 1.6,
    color: 0x8de0ff,
    inclination: 0.8
  },
  {
    name: "Neptuno",
    mass: 1.02413e26,
    distanceKm: 4498253000,
    radius: 1.5,
    color: 0x4a77ff,
    inclination: 1.8
  }
];

const planetPanel = document.getElementById("planet-panel");
const planetName = document.getElementById("planet-name");
const planetMassInput = document.getElementById("planet-mass");
const planetDistanceInput = document.getElementById("planet-distance");
const savePlanetBtn = document.getElementById("save-planet");
const closePlanetBtn = document.getElementById("close-panel");
const formulaModal = document.getElementById("config-modal");
const formulaInput = document.getElementById("formula-input");
const formulaError = document.getElementById("formula-error");
const saveFormulaBtn = document.getElementById("save-formula");
const closeFormulaBtn = document.getElementById("close-config");
const configBtn = document.getElementById("config-btn");
const timeValue = document.getElementById("time-value");
const playBtn = document.getElementById("play-btn");
const pauseBtn = document.getElementById("pause-btn");
const timeButtons = [...document.querySelectorAll(".time-btn")];

const rendererContainer = document.getElementById("renderer-container");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.setClearColor(0x030712, 1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
rendererContainer.appendChild(renderer.domElement);
renderer.domElement.style.display = "block";
renderer.domElement.style.width = "100%";
renderer.domElement.style.height = "100%";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02040a);
scene.fog = new THREE.Fog(0x02040a, 400, 1800);

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.1,
  5000
);
camera.position.set(-140, 90, 200);
camera.lookAt(0, 0, 0);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 40;
controls.maxDistance = 1200;
controls.target.set(0, 0, 0);
controls.update();

const ambientLight = new THREE.AmbientLight(0x9fb7ff, 0.15);
scene.add(ambientLight);

const hemiLight = new THREE.HemisphereLight(0x416dff, 0x050913, 0.35);
scene.add(hemiLight);

const sunLight = new THREE.PointLight(0xfff1c4, 2.6, 0, 2);
sunLight.castShadow = false;
sunLight.position.set(0, 0, 0);
scene.add(sunLight);

const sunGeometry = new THREE.SphereGeometry(6, 64, 64);
const sunMaterial = new THREE.MeshStandardMaterial({
  color: 0xffd27f,
  emissive: 0xffaa33,
  emissiveIntensity: 1.8,
  roughness: 0.4,
  metalness: 0
});
const sunMesh = new THREE.Mesh(sunGeometry, sunMaterial);
scene.add(sunMesh);

const sunGlowGeometry = new THREE.SphereGeometry(8, 48, 48);
const sunGlowMaterial = new THREE.MeshBasicMaterial({
  color: 0xfff4c2,
  transparent: true,
  opacity: 0.35,
  side: THREE.BackSide
});
const sunGlow = new THREE.Mesh(sunGlowGeometry, sunGlowMaterial);
sunGlow.scale.setScalar(1.4);
sunMesh.add(sunGlow);

createStarfield();

let formulaString =
  window.localStorage.getItem(STORAGE_KEYS.formula) || "G * m1 * m2 / (r * r)";
let computeForce = buildForceFunction(formulaString);

if (!isFormulaValid(computeForce)) {
  formulaString = "G * m1 * m2 / (r * r)";
  computeForce = buildForceFunction(formulaString);
}

formulaInput.value = formulaString;

const storedPlanets = JSON.parse(
  window.localStorage.getItem(STORAGE_KEYS.planets) || "{}"
);

const planets = basePlanetData.map((planet, index) => {
  const stored = storedPlanets[planet.name];
  const data = {
    name: planet.name,
    mass: stored?.mass ?? planet.mass,
    distanceKm: stored?.distanceKm ?? planet.distanceKm,
    radius: planet.radius,
    color: planet.color,
    inclination: planet.inclination
  };
  return createPlanetBody(data, index);
});

let selectedPlanet = null;
let isPaused = false;
let timeMultiplier = 1;
let simulatedSeconds = 0;

const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const upVector = new THREE.Vector3(0, 1, 0);

animate();

// ----- inicialización de eventos -----
window.addEventListener("resize", onWindowResize);
renderer.domElement.addEventListener("pointerdown", onPointerDown);
closePlanetBtn.addEventListener("click", () => togglePlanetPanel(false));
savePlanetBtn.addEventListener("click", onSavePlanetChanges);
configBtn.addEventListener("click", () => toggleFormulaModal(true));
closeFormulaBtn.addEventListener("click", () => toggleFormulaModal(false));
saveFormulaBtn.addEventListener("click", onSaveFormula);
playBtn.addEventListener("click", () => setSimulationPaused(false));
pauseBtn.addEventListener("click", () => setSimulationPaused(true));

timeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    timeButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    timeMultiplier = parseFloat(btn.dataset.speed);
    setSimulationPaused(false);
  });
});

setSimulationPaused(false);

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  if (!isPaused) {
    const simDeltaSeconds = delta * timeMultiplier * secondsPerRealSecond;
    simulatedSeconds += simDeltaSeconds;
    updatePlanets(simDeltaSeconds);
    updateTimeDisplay();
  }

  controls.update();
  renderer.render(scene, camera);
}

function updatePlanets(deltaSeconds) {
  planets.forEach((planet) => {
    const positionKm = planet.state.position.clone();
    const distanceKm = positionKm.length();

    if (!distanceKm) {
      return;
    }

    const distanceMeters = distanceKm * 1000;
    let force;

    try {
      force = computeForce(G, SUN_MASS, planet.data.mass, distanceMeters);
    } catch (error) {
      console.warn("Error al evaluar la fórmula personalizada. Se usa la fórmula por defecto.");
      force = (G * SUN_MASS * planet.data.mass) / (distanceMeters * distanceMeters);
    }

    if (!Number.isFinite(force)) {
      return;
    }

    const accelerationMagnitude = force / planet.data.mass; // m/s^2
    const directionToSun = positionKm.clone().normalize().multiplyScalar(-1);
    const accelerationVector = directionToSun.multiplyScalar(accelerationMagnitude / 1000); // km/s^2

    planet.state.velocity.add(accelerationVector.multiplyScalar(deltaSeconds));
    const deltaPosition = planet.state.velocity.clone().multiplyScalar(deltaSeconds);
    planet.state.position.add(deltaPosition);

    planet.mesh.position.set(
      planet.state.position.x * distanceScale,
      planet.state.position.y * distanceScale,
      planet.state.position.z * distanceScale
    );
  });
}

function updateTimeDisplay() {
  const days = Math.floor(simulatedSeconds / 86400);
  const remainingAfterDays = simulatedSeconds - days * 86400;
  const hours = Math.floor(remainingAfterDays / 3600);
  const minutes = Math.floor((remainingAfterDays - hours * 3600) / 60);

  const paddedHours = String(hours).padStart(2, "0");
  const paddedMinutes = String(minutes).padStart(2, "0");
  timeValue.textContent = `${days}d ${paddedHours}h ${paddedMinutes}m`;
}

function createPlanetBody(data, index) {
  const geometry = new THREE.SphereGeometry(data.radius, 32, 32);
  const material = new THREE.MeshStandardMaterial({
    color: data.color,
    metalness: 0.1,
    roughness: 0.6
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const initialAngle = (index / basePlanetData.length) * Math.PI * 2;
  const inclinationRadians = THREE.MathUtils.degToRad(data.inclination);

  const positionKm = new THREE.Vector3(
    Math.cos(initialAngle) * data.distanceKm,
    Math.sin(inclinationRadians) * data.distanceKm * 0.02,
    Math.sin(initialAngle) * data.distanceKm
  );

  const state = {
    position: positionKm,
    velocity: new THREE.Vector3()
  };

  const tangent = getOrbitalTangent(positionKm);
  applyCircularVelocity(data, state, tangent);

  mesh.position.set(
    state.position.x * distanceScale,
    state.position.y * distanceScale,
    state.position.z * distanceScale
  );

  scene.add(mesh);
  const orbitLine = createOrbitLine(data.distanceKm);

  return { data, mesh, state, orbitLine };
}

function applyCircularVelocity(data, state, tangentDirection) {
  const distanceKm = state.position.length();

  if (!distanceKm) {
    state.velocity.set(0, 0, 0);
    return;
  }

  const distanceMeters = distanceKm * 1000;
  let force;

  try {
    force = computeForce(G, SUN_MASS, data.mass, distanceMeters);
  } catch (error) {
    force = (G * SUN_MASS * data.mass) / (distanceMeters * distanceMeters);
  }

  const acceleration = force / data.mass; // m/s^2
  const orbitalSpeed = Math.sqrt(Math.max(acceleration * distanceMeters, 0)); // m/s
  const orbitalSpeedKm = orbitalSpeed / 1000;

  if (!Number.isFinite(orbitalSpeedKm)) {
    state.velocity.set(0, 0, 0);
    return;
  }

  state.velocity.copy(tangentDirection.multiplyScalar(orbitalSpeedKm));
}

function createOrbitLine(distanceKm) {
  const segments = 128;
  const geometry = new THREE.BufferGeometry().setFromPoints(
    generateOrbitPoints(distanceKm, segments)
  );
  const material = new THREE.LineBasicMaterial({ color: 0x1f3d63, transparent: true, opacity: 0.5 });
  const line = new THREE.LineLoop(geometry, material);
  scene.add(line);
  return line;
}

function generateOrbitPoints(distanceKm, segments) {
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(
      new THREE.Vector3(
        Math.cos(angle) * distanceKm * distanceScale,
        0,
        Math.sin(angle) * distanceKm * distanceScale
      )
    );
  }
  return points;
}

function updateOrbitLine(planet) {
  if (!planet.orbitLine) {
    return;
  }

  const segments = 128;
  const newGeometry = new THREE.BufferGeometry().setFromPoints(
    generateOrbitPoints(planet.data.distanceKm, segments)
  );

  planet.orbitLine.geometry.dispose();
  planet.orbitLine.geometry = newGeometry;
}

function getOrbitalTangent(position) {
  const tangent = new THREE.Vector3().crossVectors(upVector, position);
  if (tangent.lengthSq() === 0) {
    tangent.set(1, 0, 0);
  } else {
    tangent.normalize();
  }
  return tangent;
}

function onPointerDown(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const meshes = planets.map((planet) => planet.mesh);
  const intersects = raycaster.intersectObjects(meshes);

  if (intersects.length) {
    const mesh = intersects[0].object;
    const planet = planets.find((p) => p.mesh === mesh);
    selectPlanet(planet);
  }
}

function selectPlanet(planet) {
  selectedPlanet = planet;
  planetName.textContent = planet.data.name;
  planetMassInput.value = planet.data.mass;
  planetDistanceInput.value = planet.data.distanceKm;
  togglePlanetPanel(true);
}

function togglePlanetPanel(show) {
  if (show) {
    planetPanel.classList.remove("hidden");
  } else {
    planetPanel.classList.add("hidden");
    selectedPlanet = null;
  }
}

function onSavePlanetChanges() {
  if (!selectedPlanet) {
    return;
  }

  const newMass = parseFloat(planetMassInput.value);
  const newDistanceKm = parseFloat(planetDistanceInput.value);

  if (!Number.isFinite(newMass) || newMass <= 0) {
    alert("Introduce una masa válida en kilogramos.");
    return;
  }

  if (!Number.isFinite(newDistanceKm) || newDistanceKm <= 0) {
    alert("Introduce una distancia válida en kilómetros.");
    return;
  }

  selectedPlanet.data.mass = newMass;
  selectedPlanet.data.distanceKm = newDistanceKm;

  selectedPlanet.state.position.setLength(newDistanceKm);
  selectedPlanet.mesh.position.set(
    selectedPlanet.state.position.x * distanceScale,
    selectedPlanet.state.position.y * distanceScale,
    selectedPlanet.state.position.z * distanceScale
  );

  const tangent = getOrbitalTangent(selectedPlanet.state.position);
  applyCircularVelocity(selectedPlanet.data, selectedPlanet.state, tangent);
  updateOrbitLine(selectedPlanet);

  persistPlanetData();
  togglePlanetPanel(false);
}

function toggleFormulaModal(show) {
  if (show) {
    formulaModal.classList.remove("hidden");
    formulaError.textContent = "";
    formulaInput.value = formulaString;
  } else {
    formulaModal.classList.add("hidden");
  }
}

function onSaveFormula() {
  const newFormula = formulaInput.value.trim();
  if (!newFormula) {
    formulaError.textContent = "La fórmula no puede estar vacía.";
    return;
  }

  const newFunction = buildForceFunction(newFormula);

  if (!isFormulaValid(newFunction)) {
    formulaError.textContent = "La fórmula debe devolver un número válido.";
    return;
  }

  formulaString = newFormula;
  computeForce = newFunction;
  window.localStorage.setItem(STORAGE_KEYS.formula, formulaString);
  formulaError.textContent = "";

  planets.forEach((planet) => {
    const tangent = getOrbitalTangent(planet.state.position);
    applyCircularVelocity(planet.data, planet.state, tangent);
  });

  toggleFormulaModal(false);
}

function buildForceFunction(formula) {
  try {
    return new Function("G", "m1", "m2", "r", `return ${formula};`);
  } catch (error) {
    console.error("Fórmula inválida", error);
    return (G, m1, m2, r) => (G * m1 * m2) / (r * r);
  }
}

function isFormulaValid(fn) {
  try {
    const test = fn(G, SUN_MASS, 5.972e24, 1.496e11);
    return Number.isFinite(test);
  } catch (error) {
    return false;
  }
}

function persistPlanetData() {
  const data = {};
  planets.forEach((planet) => {
    data[planet.data.name] = {
      mass: planet.data.mass,
      distanceKm: planet.data.distanceKm
    };
  });
  window.localStorage.setItem(STORAGE_KEYS.planets, JSON.stringify(data));
}

function setSimulationPaused(paused) {
  isPaused = paused;
  updatePlayPauseButtons();
}

function updatePlayPauseButtons() {
  if (!playBtn || !pauseBtn) {
    return;
  }

  playBtn.classList.toggle("active", !isPaused);
  pauseBtn.classList.toggle("active", isPaused);
}

function createStarfield() {
  const starCount = 2000;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(starCount * 3);

  for (let i = 0; i < starCount; i++) {
    const radius = THREE.MathUtils.randFloat(400, 1600);
    const theta = THREE.MathUtils.randFloat(0, Math.PI * 2);
    const phi = THREE.MathUtils.randFloat(0, Math.PI);

    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.sin(phi) * Math.sin(theta);
    const z = radius * Math.cos(phi);

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xffffff, size: 1, sizeAttenuation: true });
  const stars = new THREE.Points(geometry, material);
  scene.add(stars);
}
