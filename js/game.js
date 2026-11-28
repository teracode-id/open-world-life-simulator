import * as THREE from "three";
import { createWorld } from "./world.js";

const $ = (id) => document.getElementById(id);
const view = $("view");
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
view.appendChild(renderer.domElement);

const { scene, player, sun, hemisphere, colliders, interactables, cars, npcs, interior, furnitureItems } = createWorld(THREE);
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 350);
const clock = new THREE.Clock();

const state = {
  playing: false, paused: false, indoors: false, driving: null,
  money: 120, health: 100, hunger: 82, energy: 90,
  inventory: { Sandwich: 0, Coffee: 0, Soda: 0 },
  time: 8, yaw: 0, pitch: 0.28, sensitivity: 1,
  savedOutside: new THREE.Vector3(20, 0, 29), toastTimer: 0,
  keys: {}, lastNeedTick: 0, npcGreeting: 0
};

player.position.set(4, 0, 4);
const cameraTarget = new THREE.Vector3();
const cameraDesired = new THREE.Vector3();
let nearest = null;

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.classList.remove("show"), 2100);
}
function showScreen(id) {
  for (const screen of ["mainMenu", "pauseMenu", "settingsMenu", "shopMenu"]) $(screen).classList.add("hidden");
  if (id) $(id).classList.remove("hidden");
}
function setPlaying(value) {
  state.playing = value;
  $("hud").classList.toggle("hidden", !value);
  if (!value) document.exitPointerLock?.();
}
function startGame(load = false) {
  if (load) loadGame();
  showScreen(null);
  setPlaying(true);
  state.paused = false;
  renderer.domElement.requestPointerLock?.();
  toast("Welcome to the neighborhood!");
}
function pauseGame() {
  if (!state.playing || $("shopMenu").classList.contains("hidden") === false ||
      $("settingsMenu").classList.contains("hidden") === false) return;
  state.paused = true;
  showScreen("pauseMenu");
  document.exitPointerLock?.();
}
function resumeGame() {
  showScreen(null);
  state.paused = false;
  renderer.domElement.requestPointerLock?.();
}
$("startButton").onclick = () => startGame(false);
$("loadButton").onclick = () => startGame(true);
$("pauseButton").onclick = pauseGame;
$("resumeButton").onclick = resumeGame;
$("saveButton").onclick = () => { saveGame(); toast("Game saved."); };
$("quitButton").onclick = () => { saveGame(); setPlaying(false); showScreen("mainMenu"); };
$("settingsButton").onclick = () => showScreen("settingsMenu");
$("pauseSettingsButton").onclick = () => showScreen("settingsMenu");
$("settingsBack").onclick = () => showScreen(state.playing ? "pauseMenu" : "mainMenu");
$("shopClose").onclick = closeShop;

$("sensitivity").addEventListener("input", (e) => state.sensitivity = Number(e.target.value));
$("quality").addEventListener("change", (e) => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, Number(e.target.value)));
  renderer.setSize(window.innerWidth, window.innerHeight);
});
document.querySelectorAll(".buy-item").forEach(button => {
  button.addEventListener("click", () => buy(button.dataset.item, Number(button.dataset.cost)));
});

function saveGame() {
  const payload = {
    x: player.position.x, z: player.position.z, money: state.money,
    health: state.health, hunger: state.hunger, energy: state.energy,
    inventory: state.inventory, time: state.time
  };
  localStorage.setItem("littleCityLifeSave", JSON.stringify(payload));
}
function loadGame() {
  try {
    const data = JSON.parse(localStorage.getItem("littleCityLifeSave"));
    if (!data) { toast("No saved game found."); return; }
    player.position.set(data.x ?? 4, 0, data.z ?? 4);
    state.money = data.money ?? 120;
    state.health = data.health ?? 100;
    state.hunger = data.hunger ?? 82;
    state.energy = data.energy ?? 90;
    state.inventory = { ...state.inventory, ...data.inventory };
    state.time = data.time ?? 8;
    toast("Saved game loaded.");
  } catch {
    toast("Could not read the saved game.");
  }
}

function buy(item, cost) {
  if (state.money < cost) { toast("Not enough money."); return; }
  state.money -= cost;
  state.inventory[item] = (state.inventory[item] || 0) + 1;
  updateHUD();
  toast(`${item} added to your inventory.`);
}
function closeShop() {
  $("shopMenu").classList.add("hidden");
  if (state.playing) renderer.domElement.requestPointerLock?.();
}
function openShop() {
  $("shopMoney").textContent = `$${Math.floor(state.money)}`;
  showScreen("shopMenu");
  document.exitPointerLock?.();
}
function useItem() {
  const item = ["Sandwich", "Soda", "Coffee"].find(name => state.inventory[name] > 0);
  if (!item) { toast("Your inventory is empty. Visit the market."); return; }
  state.inventory[item]--;
  if (item === "Sandwich") state.hunger = Math.min(100, state.hunger + 35);
  if (item === "Soda") state.hunger = Math.min(100, state.hunger + 18);
  if (item === "Coffee") state.energy = Math.min(100, state.energy + 25);
  updateHUD();
  toast(`You used a ${item.toLowerCase()}.`);
}

function onKeyDown(e) {
  const key = e.key.toLowerCase();
  state.keys[key] = true;
  if (key === "escape") {
    if (!$('shopMenu').classList.contains("hidden")) closeShop();
    else if (state.playing && !state.paused) pauseGame();
    else if (state.paused) resumeGame();
  }
  if (!state.playing || state.paused) return;
  if (key === "e") interact();
  if (key === "1") useItem();
}
function onKeyUp(e) { state.keys[e.key.toLowerCase()] = false; }
window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);
document.addEventListener("mousemove", (e) => {
  if (!state.playing || state.paused || document.pointerLockElement !== renderer.domElement) return;
  state.yaw -= e.movementX * 0.0022 * state.sensitivity;
  state.pitch = THREE.MathUtils.clamp(state.pitch + e.movementY * 0.0017 * state.sensitivity, -0.05, 0.75);
});
renderer.domElement.addEventListener("click", () => {
  if (state.playing && !state.paused && $("shopMenu").classList.contains("hidden")) {
    renderer.domElement.requestPointerLock?.();
  }
});

function distance2D(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function getPosition() { return state.driving ? state.driving.group.position : player.position; }

function findNearest() {
  const pos = getPosition();
  let best = null, bestDistance = 3.1;
  if (state.driving) {
    return { type: "vehicle", object: state.driving, distance: 0, text: "E — Exit vehicle" };
  }
  if (state.indoors) {
    for (const item of furnitureItems) {
      const d = distance2D(pos, item);
      if (d < bestDistance) { bestDistance = d; best = { type: item.type, object: item, distance: d, text: `E — ${item.type === "bed" ? "Rest in bed" : "Rest on sofa"}` }; }
    }
    if (pos.z > 3.3 && Math.abs(pos.x) < 2.8) {
      best = { type: "exitHouse", object: null, distance: 0, text: "E — Leave your house" };
    }
    return best;
  }
  for (const item of interactables) {
    const d = distance2D(pos, item);
    if (d < bestDistance) {
      bestDistance = d;
      best = { type: item.type, object: item, distance: d, text: `E — ${item.type === "shop" ? "Visit Corner Market" : "Enter your house"}` };
    }
  }
  for (const car of cars) {
    if (car.occupied) continue;
    const d = distance2D(pos, car.group.position);
    if (d < bestDistance) { bestDistance = d; best = { type: "car", object: car, distance: d, text: "E — Get in car" }; }
  }
  return best;
}

function interact() {
  nearest = findNearest();
  if (!nearest) { toast("Nothing nearby to interact with."); return; }
  if (nearest.type === "shop") { openShop(); return; }
  if (nearest.type === "house") { enterHouse(); return; }
  if (nearest.type === "exitHouse") { exitHouse(); return; }
  if (nearest.type === "car") { enterCar(nearest.object); return; }
  if (nearest.type === "vehicle") { exitCar(); return; }
  if (nearest.type === "bed") {
    state.energy = Math.min(100, state.energy + 55);
    state.time = (state.time + 2.5) % 24;
    toast("A good rest. Feeling refreshed!");
  } else {
    state.energy = Math.min(100, state.energy + 15);
    toast("You take a little break.");
  }
  updateHUD();
}
function enterHouse() {
  state.savedOutside.copy(player.position);
  state.indoors = true;
  interior.visible = true;
  player.position.set(0, -100, 2.7);
  player.rotation.y = Math.PI;
  state.yaw = Math.PI;
  toast("Welcome home.");
}
function exitHouse() {
  state.indoors = false;
  interior.visible = false;
  player.position.copy(state.savedOutside);
  toast("Back outside.");
}
function enterCar(car) {
  state.driving = car;
  car.occupied = true;
  player.visible = false;
  car.speed = 0;
  toast("W/S drive · A/D steer · E exit");
}
function exitCar() {
  const car = state.driving;
  if (!car) return;
  const side = new THREE.Vector3(2.2, 0, 0).applyAxisAngle(new THREE.Vector3(0,1,0), car.heading);
  player.position.copy(car.group.position).add(side);
  player.visible = true;
  car.occupied = false;
  state.driving = null;
  toast("You stepped out of the car.");
}

function blocked(x, z, radius = 0.48, indoor = state.indoors, ignoreCar = null) {
  if (indoor) {
    if (Math.abs(x) > 5.25 || z < -4.25 || z > 3.9) return true;
    const furnitureBoxes = [
      { x: -3.6, z: -2.7, w: 2.9, d: 3.6 },
      { x: 2.8, z: -2.7, w: 3.4, d: 1.7 },
      { x: 1.3, z: 1.2, w: 2.3, d: 1.6 }
    ];
    return furnitureBoxes.some(b => Math.abs(x-b.x) < b.w/2+radius && Math.abs(z-b.z) < b.d/2+radius);
  }
  if (Math.abs(x) > 108 || Math.abs(z) > 108) return true;
  return colliders.some(c => {
    if (c.car === ignoreCar) return false;
    if (c.tag === "car" && c.car?.occupied) return false;
    return Math.abs(x-c.x) < c.w/2+radius && Math.abs(z-c.z) < c.d/2+radius;
  });
}
function moveWithCollision(object, dx, dz, radius = 0.48, indoor = state.indoors, ignoreCar = null) {
  const nx = object.position.x + dx;
  if (!blocked(nx, object.position.z, radius, indoor, ignoreCar)) object.position.x = nx;
  const nz = object.position.z + dz;
  if (!blocked(object.position.x, nz, radius, indoor, ignoreCar)) object.position.z = nz;
}

function updatePlayer(dt) {
  if (state.driving) { updateCar(dt); return; }
  const forward = (state.keys.w ? 1 : 0) - (state.keys.s ? 1 : 0);
  const sideways = (state.keys.d ? 1 : 0) - (state.keys.a ? 1 : 0);
  const moving = forward !== 0 || sideways !== 0;
  if (!moving) return;
  const speed = state.keys.shift ? 7.2 : 4.4;
  const direction = new THREE.Vector3(sideways, 0, -forward);
  direction.normalize().applyAxisAngle(new THREE.Vector3(0,1,0), state.yaw);
  moveWithCollision(player, direction.x * speed * dt, direction.z * speed * dt);
  player.rotation.y = Math.atan2(direction.x, direction.z);
  state.energy = Math.max(0, state.energy - dt * (state.keys.shift ? 0.55 : 0.12));
}
function updateCar(dt) {
  const car = state.driving;
  const throttle = (state.keys.w ? 1 : 0) - (state.keys.s ? 1 : 0);
  const steering = (state.keys.a ? 1 : 0) - (state.keys.d ? 1 : 0);
  car.speed += throttle * 12 * dt;
  car.speed *= Math.pow(0.985, dt * 60);
  car.speed = THREE.MathUtils.clamp(car.speed, -7, 18);
  car.heading += steering * dt * Math.min(Math.abs(car.speed) / 5, 1) * (car.speed < 0 ? -1 : 1) * 1.7;
  car.group.rotation.y = car.heading;
  const dx = Math.sin(car.heading) * car.speed * dt;
  const dz = Math.cos(car.heading) * car.speed * dt;
  const oldX = car.group.position.x, oldZ = car.group.position.z;
  moveWithCollision(car.group, dx, dz, 1.1, false, car);
  if (car.group.position.x === oldX && car.group.position.z === oldZ) car.speed *= -0.18;
  const collider = colliders.find(c => c.car === car);
  if (collider) { collider.x = car.group.position.x; collider.z = car.group.position.z; }
}

function updateNPCs(dt) {
  for (const npc of npcs) {
    npc.timer -= dt;
    if (npc.timer <= 0) { npc.dir += (Math.random() - 0.5) * 2.5; npc.timer = 1.5 + Math.random() * 3; }
    const nx = npc.group.position.x + Math.sin(npc.dir) * npc.speed * dt;
    const nz = npc.group.position.z + Math.cos(npc.dir) * npc.speed * dt;
    if (blocked(nx, nz, 0.45, false)) npc.dir += Math.PI * (0.6 + Math.random() * 0.5);
    else {
      npc.group.position.x = nx;
      npc.group.position.z = nz;
      npc.group.rotation.y = npc.dir;
    }
    if (!state.indoors && distance2D(npc.group.position, player.position) < 2.3 && state.npcGreeting <= 0) {
      state.npcGreeting = 7;
      toast("A neighbor waves hello.");
    }
  }
}

function updateCamera(dt) {
  const targetObject = state.driving ? state.driving.group : player;
  cameraTarget.set(targetObject.position.x, targetObject.position.y + (state.indoors ? 1.3 : 1.5), targetObject.position.z);
  const distance = state.driving ? 8.5 : 6.5;
  const horizontal = Math.cos(state.pitch) * distance;
  cameraDesired.set(
    cameraTarget.x + Math.sin(state.yaw) * horizontal,
    cameraTarget.y + 2.4 + Math.sin(state.pitch) * distance,
    cameraTarget.z + Math.cos(state.yaw) * horizontal
  );
  camera.position.lerp(cameraDesired, 1 - Math.pow(0.001, dt));
  camera.lookAt(cameraTarget);
}

function updateNeeds(dt) {
  state.time = (state.time + dt * 0.035) % 24;
  state.npcGreeting = Math.max(0, state.npcGreeting - dt);
  state.lastNeedTick += dt;
  if (state.lastNeedTick > 4) {
    state.lastNeedTick = 0;
    state.hunger = Math.max(0, state.hunger - 0.55);
    if (state.hunger <= 0) state.health = Math.max(0, state.health - 1);
    if (state.health <= 0) {
      state.health = 100; state.hunger = 60; state.money = Math.max(0, state.money - 20);
      player.position.set(4, 0, 4); toast("You fainted and woke up at the park clinic. -$20");
    }
  }
  const daylight = Math.max(0, Math.sin((state.time / 24) * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5);
  sun.intensity = 0.12 + daylight * 2.1;
  hemisphere.intensity = 0.35 + daylight * 1.35;
  const sky = new THREE.Color().lerpColors(new THREE.Color(0x172b49), new THREE.Color(0x9ac9d3), daylight);
  scene.background.copy(sky);
  scene.fog.color.copy(sky);
}

function updateHUD() {
  $("health").textContent = Math.floor(state.health);
  $("money").textContent = `$${Math.floor(state.money)}`;
  const hours = Math.floor(state.time);
  const minutes = Math.floor((state.time % 1) * 60);
  $("clock").textContent = `${String(hours).padStart(2,"0")}:${String(minutes).padStart(2,"0")}`;
  $("hungerBar").style.width = `${state.hunger}%`;
  $("energyBar").style.width = `${state.energy}%`;
  $("inventory").textContent = `Bag: Sandwich ${state.inventory.Sandwich} · Coffee ${state.inventory.Coffee} · Soda ${state.inventory.Soda}  |  1: use`;
  if (!$('shopMenu').classList.contains("hidden")) $("shopMoney").textContent = `$${Math.floor(state.money)}`;
}

function updatePrompt() {
  nearest = findNearest();
  $("prompt").textContent = nearest?.text || (state.driving ? "W/S drive · A/D steer · E exit" : "");
}

function drawMinimap() {
  const canvas = $("minimap");
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height, scale = 0.62;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = "#6a9c6c"; ctx.fillRect(0,0,w,h);
  ctx.fillStyle = "#343b3e";
  for (const p of [-80,-40,0,40,80]) {
    const x = w/2 + p*scale, y = h/2 + p*scale;
    ctx.fillRect(x-4,0,8,h); ctx.fillRect(0,y-4,w,8);
  }
  ctx.fillStyle = "#d79c65";
  ctx.fillRect(w/2+(-20)*scale-4,h/2+(-20)*scale-4,8,8);
  ctx.fillStyle = "#e7d6b8";
  ctx.fillRect(w/2+20*scale-4,h/2+20*scale-4,8,8);
  for (const npc of npcs) {
    ctx.fillStyle = "#f3d37a";
    ctx.beginPath(); ctx.arc(w/2+npc.group.position.x*scale,h/2+npc.group.position.z*scale,2,0,Math.PI*2); ctx.fill();
  }
  const pos = getPosition();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(w/2+pos.x*scale,h/2+pos.z*scale,4,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle = "#173b35"; ctx.lineWidth = 2; ctx.stroke();
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.playing && !state.paused && $("shopMenu").classList.contains("hidden")) {
    updatePlayer(dt);
    updateNPCs(dt);
    updateNeeds(dt);
    updateCamera(dt);
    updatePrompt();
    updateHUD();
    drawMinimap();
  } else {
    updateCamera(dt);
  }
  renderer.render(scene, camera);
}
frame();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
window.addEventListener("beforeunload", () => {
  if (state.playing) saveGame();
});
updateHUD();
showScreen("mainMenu");
