export function createWorld(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ac9d3);
  scene.fog = new THREE.Fog(0x9ac9d3, 100, 260);

  const hemisphere = new THREE.HemisphereLight(0xd9f3ff, 0x5b5948, 1.6);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffe6bd, 2.2);
  sun.position.set(-45, 80, 35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -110;
  sun.shadow.camera.right = 110;
  sun.shadow.camera.top = 110;
  sun.shadow.camera.bottom = -110;
  scene.add(sun);

  const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const mats = {
    grass: mat(0x6a9c6c), road: mat(0x343b3e), sidewalk: mat(0xc8c3b4),
    white: mat(0xf2eee3), dark: mat(0x303a3b), glass: new THREE.MeshStandardMaterial({
      color: 0x8bc4ce, roughness: 0.28, metalness: 0.12
    })
  };
  const colliders = [];
  const interactables = [];
  const cars = [];
  const npcs = [];
  const city = new THREE.Group();
  scene.add(city);

  function box(parent, x, y, z, w, h, d, material, cast = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function collider(x, z, w, d, minY = -2, maxY = 20, tag = "building") {
    colliders.push({ x, z, w, d, minY, maxY, tag });
  }

  box(city, 0, -0.3, 0, 230, 0.5, 230, mats.grass, false);

  for (const p of [-80, -40, 0, 40, 80]) {
    box(city, p, 0.01, 0, 12, 0.08, 220, mats.road, false);
    box(city, 0, 0.01, p, 220, 0.08, 12, mats.road, false);
    for (let t = -100; t <= 100; t += 10) {
      box(city, p, 0.07, t, 0.12, 0.02, 4, mats.white, false);
      box(city, t, 0.07, p, 4, 0.02, 0.12, mats.white, false);
    }
    for (const side of [-1, 1]) {
      box(city, p + side * 8, 0.12, 0, 3.5, 0.22, 220, mats.sidewalk, false);
      box(city, 0, 0.12, p + side * 8, 220, 0.22, 3.5, mats.sidewalk, false);
    }
  }

  const trunkMat = mat(0x705038), leafMat = mat(0x4c8054), lampMat = mat(0x30383a);
  for (const x of [-88, -48, -8, 32, 72]) {
    for (const z of [-88, -48, -8, 32, 72]) {
      if (Math.abs(x) < 10 && Math.abs(z) < 10) continue;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3, 7), trunkMat);
      trunk.position.set(x, 1.6, z);
      trunk.castShadow = true;
      city.add(trunk);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1.7, 9, 7), leafMat);
      crown.position.set(x, 4, z);
      crown.castShadow = true;
      city.add(crown);
    }
  }
  for (const p of [-60, -20, 20, 60]) {
    for (const side of [-1, 1]) {
      box(city, p + side * 9.5, 2.4, 4, 0.18, 4.8, 0.18, lampMat);
      box(city, p + side * 9.5, 4.8, 4, 1, 0.12, 0.12, mats.white);
    }
  }

  function makeBuilding(x, z, w, d, h, color, label) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    city.add(g);
    const buildingMat = mat(color);
    box(g, 0, h / 2, 0, w, h, d, buildingMat);
    box(g, 0, h + 0.12, 0, w + 0.6, 0.25, d + 0.6, mat(0x454947));
    for (let y = 2.6; y < h - 1; y += 3) {
      for (let xx = -w / 2 + 1.4; xx < w / 2 - 0.7; xx += 3) {
        box(g, xx, y, d / 2 + 0.025, 1.25, 1.35, 0.08, mats.glass, false);
        box(g, xx, y, -d / 2 - 0.025, 1.25, 1.35, 0.08, mats.glass, false);
      }
    }
    collider(x, z, w + 0.3, d + 0.3, -1, h + 1, "building");
    return { group: g, label };
  }

  const shop = makeBuilding(-20, -20, 14, 12, 10, 0xd79c65, "Corner Market");
  box(shop.group, 0, 1.25, 6.08, 3.6, 2.5, 0.12, mats.glass);
  box(shop.group, 0, 3.1, 6.12, 4.3, 0.35, 0.2, mat(0x385d54));
  interactables.push({ type: "shop", x: -20, z: -13.1, label: "Corner Market" });

  const house = makeBuilding(20, 20, 13, 12, 7, 0xe7d6b8, "Your house");
  box(house.group, 0, 7.3, 0, 14, 0.6, 13, mat(0x9a6350));
  box(house.group, 0, 1.2, 6.08, 1.5, 2.4, mat(0x000000));
  box(house.group, -3.2, 2.4, 6.08, 2, 1.7, mats.glass);
  interactables.push({ type: "house", x: 20, z: 27.1, label: "Your house" });

  const palette = [0x9ba9a4, 0xc98e72, 0xd5c48f, 0x839da0, 0xb5a6c2];
  const positions = [
    [-60,-60],[-20,-60],[20,-60],[60,-60],
    [-60,-20],[20,-20],[60,-20],
    [-60,20],[-20,20],[60,20],
    [-60,60],[-20,60],[20,60],[60,60]
  ];
  positions.forEach(([x,z], i) => {
    if ((x === -20 && z === -20) || (x === 20 && z === 20)) return;
    if ((x === -20 && z === 20)) {
      box(city, x, 0.03, z, 25, 0.12, 24, mat(0x83aa75), false);
      for (const [tx,tz] of [[-8,-7],[8,-7],[-8,7],[8,7]]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.28,2.4,7), trunkMat);
        trunk.position.set(x+tx,1.3,z+tz); city.add(trunk);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(1.5,8,7),leafMat);
        crown.position.set(x+tx,3,z+tz); city.add(crown);
      }
      box(city, x, 0.7, z, 4, 0.25, 1.2, mat(0x775b42));
      return;
    }
    makeBuilding(x, z, 13 + (i % 3) * 2, 12, 8 + (i % 3) * 3, palette[i % palette.length], "Building");
  });

  const interior = new THREE.Group();
  interior.position.set(0, -100, 0);
  interior.visible = false;
  scene.add(interior);
  const wall = mat(0xf0e7d8), floor = mat(0xb78f69), furniture = mat(0x805b43);
  box(interior, 0, -0.15, 0, 12, 0.3, 10, floor);
  box(interior, 0, 2.5, -5, 12, 5, 0.25, wall);
  box(interior, -6, 2.5, 0, 0.25, 5, 10, wall);
  box(interior, 6, 2.5, 0, 0.25, 5, 10, wall);
  box(interior, -3.1, 2.5, 5, 5.8, 5, 0.25, wall);
  box(interior, 3.1, 2.5, 5, 5.8, 5, 0.25, wall);
  box(interior, 0, 4.9, 0, 12, 0.2, 10, mat(0xe4d8c6));
  box(interior, -3.6, 0.55, -2.7, 2.8, 0.7, 3.5, furniture);
  box(interior, -3.6, 0.96, -2.7, 2.65, 0.18, 3.3, mat(0xe8e5d7));
  box(interior, -3.6, 1.2, -4.1, 2.7, 0.55, 0.3, mat(0x829caa));
  box(interior, -1.5, 0.5, -3.5, 0.9, 1, 0.9, furniture);
  box(interior, 2.8, 0.65, -2.7, 3.3, 0.8, 1.5, mat(0x567c72));
  box(interior, 1.3, 0.65, 1.2, 2.2, 0.7, 1.4, furniture);
  box(interior, 1.3, 1.1, 1.2, 2.1, 0.15, mat(0xb18a5e));
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.1,2.4,8), furniture);
  lamp.position.set(4.5,1.2,1.8); interior.add(lamp);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55,0.65,8), mat(0xe8d79b));
  shade.position.set(4.5,2.6,1.8); interior.add(shade);

  const furnitureItems = [
    { type: "bed", x: -3.6, z: -2.7, label: "Bed" },
    { type: "chair", x: 1.3, z: 1.2, label: "Living room table" },
    { type: "chair", x: 2.8, z: -2.7, label: "Sofa" }
  ];

  function makeCar(x, z, color) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    city.add(g);
    const bodyMat = mat(color, 0.45);
    box(g, 0, 0.75, 0, 2.1, 0.75, 4, bodyMat);
    box(g, 0, 1.35, -0.25, 1.65, 0.65, 2.1, mats.glass);
    const wheelMat = mat(0x202426);
    for (const wx of [-1.05,1.05]) for (const wz of [-1.25,1.25]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.28,10), wheelMat);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(wx,0.4,wz); g.add(wheel);
    }
    const car = { group: g, speed: 0, heading: 0, occupied: false, x, z };
    cars.push(car);
    colliders.push({ x, z, w: 2.4, d: 4.4, minY: 0, maxY: 2.5, tag: "car", car });
    return car;
  }
  makeCar(-4, 4, 0x54a7a0);
  makeCar(45, -4, 0xd7755c);
  makeCar(-45, 4, 0xe3bd5a);

  const npcColors = [0x637fc1, 0xd17a7a, 0x79a877, 0xc28b52, 0x9276ad];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const x = -26 + (i % 4) * 17;
    const z = -10 + Math.floor(i / 4) * 20;
    g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.85, 3, 7), mat(npcColors[i % npcColors.length]));
    body.position.y = 1.05; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 7), mat(0xe6b995));
    head.position.y = 1.9; head.castShadow = true; g.add(head);
    scene.add(g);
    npcs.push({ group: g, dir: Math.random() * Math.PI * 2, timer: 1 + Math.random() * 4, speed: 0.8 + Math.random() * 0.45 });
  }

  const player = new THREE.Group();
  const shirt = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.8, 4, 8), mat(0x4a9c86));
  shirt.position.y = 1.05; shirt.castShadow = true; player.add(shirt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat(0xe9bd98));
  head.position.y = 1.95; head.castShadow = true; player.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.33, 8, 6), mat(0x49382e));
  hair.scale.y = 0.55; hair.position.y = 2.13; player.add(hair);
  scene.add(player);

  return {
    scene, city, player, sun, hemisphere, colliders, interactables, cars, npcs,
    interior, furnitureItems
  };
}
