import * as THREE from "./node_modules/three/build/three.module.js";
import { RoomEnvironment } from "./node_modules/three/examples/jsm/environments/RoomEnvironment.js";

const COLORS = {
  background: 0x020813,
  cyan: 0x7cf7ff,
  cyanDeep: 0x1ec7ff,
  gold: 0xf8b55d,
  red: 0xa3142a,
  redDeep: 0x5f0f1c,
  steel: 0x4b5568,
  graphite: 0x111723,
  pale: 0xe7f7ff,
};

export function initJarvis3D({
  heroCanvas,
  corridorCanvas,
  vaultCanvas,
  armCanvas,
  galleryCanvases = [],
  onArmImpact,
  onArmStatus,
  onReactorPulse,
} = {}) {
  const systems = new Map();

  if (heroCanvas) {
    systems.set("hero", createHeroSentinelScene(heroCanvas, { onReactorPulse }));
  }

  if (corridorCanvas) {
    systems.set(
      "corridor",
      createReferencePodScene(corridorCanvas, {
        variant: "corridor-grid",
      })
    );
  }

  if (vaultCanvas) {
    systems.set("vault", createSuitVaultScene(vaultCanvas));
  }

  if (armCanvas) {
    systems.set(
      "arm",
      createArmLabScene(armCanvas, {
        onArmImpact,
        onArmStatus,
      })
    );
  }

  galleryCanvases.forEach(({ key, canvas, variant }) => {
    if (canvas && key) {
      systems.set(key, createGalleryInstallationScene(canvas, { variant }));
    }
  });

  const clock = new THREE.Clock();
  let raf = 0;

  const loop = () => {
    const delta = clock.getDelta();
    const elapsed = clock.elapsedTime;
    systems.forEach((system) => {
      system.update?.({ elapsed, delta });
    });
    raf = window.requestAnimationFrame(loop);
  };

  loop();

  return {
    pulse() {
      systems.get("hero")?.pulse?.();
      systems.get("vault")?.pulse?.();
      systems.get("corridor")?.pulse?.();
    },
    setMode(mode) {
      systems.forEach((system) => system.setMode?.(mode));
    },
    setSceneActive(key, active) {
      systems.get(key)?.setActive?.(active);
    },
    triggerOuch() {
      systems.get("arm")?.impact?.();
    },
    dispose() {
      window.cancelAnimationFrame(raf);
      systems.forEach((system) => system.dispose?.());
    },
  };
}

export function mountStandaloneArmViewer(canvas, callbacks = {}) {
  const system = createArmLabScene(canvas, {
    standalone: true,
    onArmImpact: callbacks.onArmImpact,
    onArmStatus: callbacks.onArmStatus,
  });
  const clock = new THREE.Clock();
  let raf = 0;

  const loop = () => {
    const delta = clock.getDelta();
    const elapsed = clock.elapsedTime;
    system.update({ elapsed, delta });
    raf = window.requestAnimationFrame(loop);
  };

  loop();

  return {
    impact: system.impact,
    dispose() {
      window.cancelAnimationFrame(raf);
      system.dispose?.();
    },
  };
}

export function createHeroSentinelScene(canvas, { onReactorPulse } = {}) {
  const runtime = createSceneRuntime(canvas, {
    cameraPosition: [0, 2.8, 8.9],
    target: [0, 2.05, 0.2],
    fogDensity: 0.045,
  });
  const { scene, camera, renderer, resize } = runtime;
  const pointer = { x: 0, y: 0 };
  let active = true;

  scene.add(createTechFloor(8.5, { accentColor: COLORS.cyan }));
  scene.add(createVaultArches(3.6, 6));
  scene.add(createCeilingLattice());

  const sentinel = createMark50Sentinel({
    scale: 1.14,
    appendages: true,
    heroic: true,
  });
  sentinel.group.position.y = 0.58;
  scene.add(sentinel.group);

  const orbiters = createOrbiters(6, 2.8);
  scene.add(orbiters);

  const ringStack = createOrbitalRingStack();
  scene.add(ringStack);

  const pulseCore = createPulseCore();
  pulseCore.position.set(0, 2.1, 0);
  scene.add(pulseCore);

  canvas.addEventListener("pointermove", (event) => {
    const bounds = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
  });

  canvas.addEventListener("pointerleave", () => {
    pointer.x = 0;
    pointer.y = 0;
  });

  canvas.addEventListener("pointerdown", () => {
    sentinel.pulse(2.6);
    onReactorPulse?.();
  });

  return {
    setActive(next) {
      active = next;
    },
    pulse() {
      sentinel.pulse(2.2);
    },
    setMode(mode) {
      if (mode === "combat") {
        sentinel.setGlow(COLORS.gold, 2.2);
      } else if (mode === "stealth") {
        sentinel.setGlow(0xa9f3ff, 0.9);
      } else if (mode === "analysis") {
        sentinel.setGlow(COLORS.cyanDeep, 1.8);
      } else {
        sentinel.setGlow(COLORS.cyan, 1.3);
      }
    },
    update({ elapsed, delta }) {
      resize();
      if (!active) {
        return;
      }

      sentinel.group.rotation.y += (pointer.x * 0.22 - sentinel.group.rotation.y) * 0.07;
      sentinel.group.rotation.x += (-pointer.y * 0.08 - sentinel.group.rotation.x) * 0.05;
      sentinel.group.position.y = 0.58 + Math.sin(elapsed * 1.35) * 0.08;
      sentinel.tick(elapsed, delta);

      orbiters.rotation.y = elapsed * 0.28;
      orbiters.rotation.x = Math.sin(elapsed * 0.24) * 0.16;
      ringStack.rotation.y = -elapsed * 0.14;
      ringStack.children.forEach((ring, index) => {
        ring.rotation.z = elapsed * (0.1 + index * 0.03);
      });
      pulseCore.material.opacity = 0.25 + (Math.sin(elapsed * 2.8) + 1) * 0.08;

      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        pointer.x * 0.34,
        3.4,
        delta
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        2.8 - pointer.y * 0.18,
        3.4,
        delta
      );
      camera.lookAt(0, 2.05, 0.2);
      renderer.render(scene, camera);
    },
    dispose() {
      runtime.dispose();
    },
  };
}

export function createSuitVaultScene(canvas) {
  const runtime = createSceneRuntime(canvas, {
    cameraPosition: [0, 2.4, 6.6],
    target: [0, 1.7, 0],
    fogDensity: 0.05,
  });
  const { scene, camera, renderer, resize } = runtime;
  let active = true;
  let pulseAmount = 0;

  scene.add(createTechFloor(5.3, { accentColor: COLORS.gold }));
  scene.add(createVaultArches(2.55, 8));
  scene.add(createFloatingPanelRing());

  const pedestal = createGlowPedestal(1.55, COLORS.gold);
  scene.add(pedestal);

  const suit = createMark50Sentinel({
    scale: 0.96,
    appendages: false,
    heroic: false,
  });
  suit.group.position.y = 0.53;
  scene.add(suit.group);

  const halo = createHaloArray(3, 1.32);
  halo.position.y = 2.7;
  scene.add(halo);

  return {
    setActive(next) {
      active = next;
    },
    pulse() {
      pulseAmount = 1.4;
      suit.pulse(1.2);
    },
    setMode(mode) {
      if (mode === "combat") {
        suit.setGlow(COLORS.gold, 2);
      } else if (mode === "stealth") {
        suit.setGlow(0xa9f3ff, 0.85);
      } else {
        suit.setGlow(COLORS.cyan, 1.12);
      }
    },
    update({ elapsed, delta }) {
      resize();
      if (!active) {
        return;
      }

      pulseAmount = Math.max(0, pulseAmount * 0.92 - 0.02);
      suit.group.rotation.y = elapsed * 0.34;
      suit.group.position.y = 0.53 + Math.sin(elapsed * 1.1) * 0.04;
      suit.tick(elapsed, delta);
      halo.rotation.y = -elapsed * 0.22;
      halo.rotation.x = Math.sin(elapsed * 0.35) * 0.12;
      pedestal.children[1].material.emissiveIntensity = 1.25 + pulseAmount * 0.9;

      camera.position.z = 6.6 + Math.sin(elapsed * 0.25) * 0.18;
      camera.lookAt(0, 1.7, 0);
      renderer.render(scene, camera);
    },
    dispose() {
      runtime.dispose();
    },
  };
}

export function createReferencePodScene(canvas, { variant = "corridor-grid" } = {}) {
  const runtime = createSceneRuntime(canvas, {
    cameraPosition: [0, 1.95, 6.2],
    target: [0, 1.45, 0],
    fogDensity: 0.055,
  });
  const { scene, camera, renderer, resize } = runtime;
  let active = true;

  scene.add(createTechFloor(4.8, { accentColor: COLORS.cyanDeep }));
  const installation = createReferenceInstallation(variant);
  installation.group.position.y = 0.38;
  scene.add(installation.group);

  const shell = createVaultArches(2.15, 5);
  scene.add(shell);

  return {
    setActive(next) {
      active = next;
    },
    pulse() {
      installation.pulse?.();
    },
    setMode(mode) {
      installation.setMode?.(mode);
    },
    update({ elapsed, delta }) {
      resize();
      if (!active) {
        return;
      }

      installation.tick(elapsed, delta);
      shell.rotation.y = elapsed * 0.06;
      camera.position.x = Math.sin(elapsed * 0.32) * 0.24;
      camera.position.z = 6.2 + Math.cos(elapsed * 0.27) * 0.18;
      camera.lookAt(0, 1.45, 0);
      renderer.render(scene, camera);
    },
    dispose() {
      runtime.dispose();
    },
  };
}

export function createGalleryInstallationScene(canvas, { variant = "guard-pod" } = {}) {
  const runtime = createSceneRuntime(canvas, {
    cameraPosition: [0, 1.65, 4.9],
    target: [0, 1.2, 0],
    fogDensity: 0.06,
  });
  const { scene, camera, renderer, resize } = runtime;
  let active = true;

  scene.add(createTechFloor(3.4, { accentColor: COLORS.cyan }));
  const installation = createReferenceInstallation(variant);
  installation.group.position.y = 0.25;
  scene.add(installation.group);

  return {
    setActive(next) {
      active = next;
    },
    setMode(mode) {
      installation.setMode?.(mode);
    },
    update({ elapsed, delta }) {
      resize();
      if (!active) {
        return;
      }

      installation.tick(elapsed, delta);
      camera.position.z = 4.9 + Math.sin(elapsed * 0.34) * 0.08;
      camera.lookAt(0, 1.2, 0);
      renderer.render(scene, camera);
    },
    dispose() {
      runtime.dispose();
    },
  };
}

export function createArmLabScene(
  canvas,
  { onArmImpact, onArmStatus, standalone = false } = {}
) {
  const runtime = createSceneRuntime(canvas, {
    cameraPosition: [0.2, 3.7, 10.8],
    target: [0.2, 2.35, 0.85],
    fogDensity: 0.06,
  });
  const { scene, camera, renderer, resize } = runtime;

  let active = true;
  let hasPointerMoved = false;
  let lastPointerTime = 0;
  let manualGrip = 0;
  let pulseHold = 0;
  let flash = 0;
  let mode = "advisory";

  const pointer = new THREE.Vector2(0, 0.12);
  const desiredTarget = new THREE.Vector3(0.85, 3.15, 1.75);
  const activeTarget = desiredTarget.clone();
  const cameraBasePosition = new THREE.Vector3(0.2, 3.7, 10.8);
  const cameraLookTarget = new THREE.Vector3(0.2, 2.35, 0.85);

  const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0x05070c,
    metalness: 0.25,
    roughness: 0.9,
  });

  const floor = new THREE.Mesh(new THREE.CircleGeometry(8.5, 96), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  scene.add(floor);

  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(3.9, 64),
    new THREE.MeshBasicMaterial({
      map: createRadialTexture(),
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.04;
  scene.add(glow);

  const gridRing = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.42, 96),
    new THREE.MeshBasicMaterial({
      color: COLORS.cyan,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
    })
  );
  gridRing.rotation.x = -Math.PI / 2;
  gridRing.position.y = 0.045;
  scene.add(gridRing);

  const ambient = new THREE.HemisphereLight(0x8ca2bd, 0x020202, 0.34);
  scene.add(ambient);

  const keyLight = new THREE.SpotLight(0xffffff, 120, 24, Math.PI / 6, 0.42, 1.5);
  keyLight.position.set(5.4, 8.2, 5.2);
  keyLight.target.position.set(0, 2.3, 0.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.00008;
  scene.add(keyLight, keyLight.target);

  const rimLight = new THREE.PointLight(COLORS.cyanDeep, 10, 14, 2);
  rimLight.position.set(-4.2, 4.6, -3.2);
  scene.add(rimLight);

  const floorGlow = new THREE.PointLight(COLORS.cyan, 3.4, 10, 2.2);
  floorGlow.position.set(0, 1.1, 2.1);
  scene.add(floorGlow);

  const armRig = createMechanicalArm();
  scene.add(armRig.root);

  const targetBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 20, 20),
    new THREE.MeshBasicMaterial({
      color: COLORS.pale,
      transparent: true,
      opacity: 0.42,
    })
  );
  targetBeacon.visible = false;
  scene.add(targetBeacon);

  const setPointerFromEvent = (event) => {
    const bounds = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -(((event.clientY - bounds.top) / bounds.height) * 2 - 1);
    lastPointerTime = performance.now();
    hasPointerMoved = true;
  };

  canvas.addEventListener("pointermove", setPointerFromEvent, { passive: true });
  canvas.addEventListener("pointerdown", (event) => {
    setPointerFromEvent(event);
    manualGrip = 1;
    flash = 1.6;
    pulseHold = 0.28;
    onArmImpact?.();
  });
  canvas.addEventListener("pointerup", () => {
    manualGrip = 0;
  });
  canvas.addEventListener("pointerleave", () => {
    manualGrip = 0;
  });

  const setArmAccent = (color) => {
    rimLight.color.setHex(color);
    floorGlow.color.setHex(color);
    armRig.accentLight.material.color.setHex(color);
    armRig.accentLight.material.emissive.setHex(color);
  };

  return {
    setActive(next) {
      active = standalone ? true : next;
    },
    impact() {
      flash = 1.8;
      pulseHold = 0.3;
      onArmImpact?.();
    },
    setMode(nextMode) {
      mode = nextMode;
      if (mode === "combat") {
        setArmAccent(COLORS.gold);
      } else if (mode === "stealth") {
        setArmAccent(0xbdf7ff);
      } else {
        setArmAccent(COLORS.cyan);
      }
    },
    update({ elapsed, delta }) {
      resize();
      if (!active) {
        return;
      }

      const pointerFresh = performance.now() - lastPointerTime < 2200;

      if (hasPointerMoved && pointerFresh) {
        desiredTarget.set(
          0.9 + pointer.x * 2.2,
          2.95 + pointer.y * 1.5,
          1.25 + (1 - Math.abs(pointer.x)) * 0.95
        );
      } else {
        desiredTarget.set(
          1.2 + Math.sin(elapsed * 0.6) * 0.45,
          3.05 + Math.sin(elapsed * 0.85) * 0.32,
          1.6 + Math.cos(elapsed * 0.55) * 0.22
        );
      }

      activeTarget.lerp(desiredTarget, 1 - Math.exp(-delta * 4.6));
      targetBeacon.position.copy(activeTarget);
      updateMechanicalArm({
        armRig,
        activeTarget,
        delta,
        elapsed,
        manualGrip,
        pulseHold,
      });

      pulseHold = Math.max(0, pulseHold - delta);
      flash = Math.max(0, flash * 0.9 - delta * 0.08);

      glow.material.opacity = 0.27 + flash * 0.1;
      floorGlow.intensity = 2.9 + flash * 1.8;
      armRig.accentLight.material.emissiveIntensity = 0.8 + flash * 1.2;
      armRig.accentLight.scale.setScalar(1 + flash * 0.12);

      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        cameraBasePosition.x + pointer.x * 0.2,
        3.6,
        delta
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        cameraBasePosition.y + pointer.y * 0.08,
        3.6,
        delta
      );
      camera.lookAt(cameraLookTarget);

      const status =
        pulseHold > 0.05 || manualGrip > 0.5
          ? "Grip engaged"
          : hasPointerMoved && pointerFresh
            ? "Tracking pointer"
            : "Idle scan";

      onArmStatus?.({
        status,
        coords: `Target ${activeTarget.x.toFixed(2)} / ${activeTarget.y.toFixed(
          2
        )} / ${activeTarget.z.toFixed(2)}`,
      });

      renderer.render(scene, camera);
    },
    dispose() {
      runtime.dispose();
    },
  };
}

function createSceneRuntime(
  canvas,
  { cameraPosition = [0, 2, 6], target = [0, 1.5, 0], fogDensity = 0.05 } = {}
) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.background);
  scene.fog = new THREE.FogExp2(COLORS.background, fogDensity);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(...cameraPosition);
  camera.lookAt(...target);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    canvas,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.05).texture;
  pmremGenerator.dispose();

  const ambient = new THREE.AmbientLight(0x98c8ff, 1.2);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
  keyLight.position.set(4, 7, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(COLORS.cyan, 18, 22, 2);
  rimLight.position.set(-2.8, 3.8, 2.3);
  scene.add(rimLight);

  const warmLight = new THREE.PointLight(COLORS.gold, 8, 12, 2);
  warmLight.position.set(2.8, 1.8, 2.2);
  scene.add(warmLight);

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) {
      return;
    }
    const dpr = renderer.getPixelRatio();
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
  };

  resize();

  return {
    scene,
    camera,
    renderer,
    resize,
    dispose() {
      renderer.dispose();
    },
  };
}

function createMark50Sentinel({ scale = 1, appendages = false, heroic = true } = {}) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const red = armorMaterial(COLORS.red, 0.86, 0.22);
  const redDark = armorMaterial(COLORS.redDeep, 0.82, 0.34);
  const gold = armorMaterial(COLORS.gold, 0.92, 0.28);
  const steel = armorMaterial(COLORS.steel, 0.42, 0.48);
  const graphite = armorMaterial(COLORS.graphite, 0.52, 0.6);
  const glow = glowMaterial(COLORS.cyan, 1.25);

  const torso = new THREE.Group();
  torso.position.y = 1.76;
  group.add(torso);

  torso.add(createMesh(new THREE.BoxGeometry(1.36, 1.46, 0.82), red, [0, 0, 0]));
  torso.add(createMesh(new THREE.BoxGeometry(1.08, 0.58, 0.2), gold, [0, 0.32, 0.42]));
  torso.add(createMesh(new THREE.BoxGeometry(0.88, 0.24, 0.16), graphite, [0, 0.62, 0.28]));
  torso.add(createMesh(new THREE.BoxGeometry(0.78, 0.92, 0.22), redDark, [0, -0.18, 0.34]));

  const arcCore = createMesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.08, 3),
    glow,
    [0, 0.08, 0.48],
    [Math.PI / 2, 0, Math.PI]
  );
  const arcFrame = createMesh(
    new THREE.TorusGeometry(0.28, 0.032, 12, 30),
    glow,
    [0, 0.08, 0.45],
    [Math.PI / 2, 0, 0]
  );
  torso.add(arcCore, arcFrame);

  const abdominalSlats = new THREE.Group();
  for (let index = 0; index < 4; index += 1) {
    abdominalSlats.add(
      createMesh(
        new THREE.BoxGeometry(0.74 - index * 0.08, 0.08, 0.18),
        gold,
        [0, -0.18 - index * 0.16, 0.42 - index * 0.02]
      )
    );
  }
  torso.add(abdominalSlats);

  const collar = createMesh(new THREE.BoxGeometry(0.84, 0.22, 0.52), steel, [0, 0.76, 0.12]);
  torso.add(collar);

  const head = createHelmet(red, gold, glow);
  head.group.position.y = 1.02;
  torso.add(head.group);

  const leftArm = createArmorArm(red, gold, steel, glow, 1);
  const rightArm = createArmorArm(red, gold, steel, glow, -1);
  leftArm.group.position.set(0.94, 0.44, 0);
  rightArm.group.position.set(-0.94, 0.44, 0);
  torso.add(leftArm.group, rightArm.group);

  const pelvis = createMesh(new THREE.BoxGeometry(1.04, 0.52, 0.64), steel, [0, 1.02, 0]);
  group.add(pelvis);
  group.add(createMesh(new THREE.BoxGeometry(0.7, 0.16, 0.28), gold, [0, 1.03, 0.28]));

  const leftLeg = createArmorLeg(red, gold, steel, glow, 1);
  const rightLeg = createArmorLeg(red, gold, steel, glow, -1);
  leftLeg.group.position.set(0.35, 0.95, 0);
  rightLeg.group.position.set(-0.35, 0.95, 0);
  group.add(leftLeg.group, rightLeg.group);

  if (heroic) {
    leftArm.shoulder.rotation.z = 0.18;
    rightArm.shoulder.rotation.z = -0.22;
    leftArm.elbow.rotation.z = -0.24;
    rightArm.elbow.rotation.z = 0.32;
    leftLeg.hip.rotation.z = 0.04;
    rightLeg.hip.rotation.z = -0.05;
  } else {
    leftArm.shoulder.rotation.z = 0.08;
    rightArm.shoulder.rotation.z = -0.08;
  }

  const appendageArray = appendages ? createNanotechArray(glow) : null;
  if (appendageArray) {
    appendageArray.position.set(0, 2.08, -0.2);
    group.add(appendageArray);
  }

  let pulseTime = 0;
  let glowColor = COLORS.cyan;
  let glowIntensity = 1.25;

  const emissiveTargets = [
    arcCore,
    arcFrame,
    head.eyeLeft,
    head.eyeRight,
    leftArm.palmGlow,
    rightArm.palmGlow,
    leftLeg.thighGlow,
    rightLeg.thighGlow,
  ];

  return {
    group,
    pulse(strength = 1.6) {
      pulseTime = Math.max(pulseTime, strength);
    },
    setGlow(color, intensity) {
      glowColor = color;
      glowIntensity = intensity;
      emissiveTargets.forEach((mesh) => {
        mesh.material.color.setHex(color);
        mesh.material.emissive.setHex(color);
        mesh.material.emissiveIntensity = intensity;
      });
      appendageArray?.children.forEach((child) => {
        child.material.color.setHex(color);
        child.material.emissive.setHex(color);
      });
    },
    tick(elapsed, delta) {
      const shimmer = (Math.sin(elapsed * 3.1) + 1) * 0.22;
      const intensity = glowIntensity + shimmer + pulseTime * 0.75;
      emissiveTargets.forEach((mesh) => {
        mesh.material.emissiveIntensity = intensity;
      });
      leftArm.tick(elapsed, 1);
      rightArm.tick(elapsed + 0.35, -1);
      leftLeg.tick(elapsed, 1);
      rightLeg.tick(elapsed + 0.25, -1);
      if (appendageArray) {
        appendageArray.children.forEach((blade, index) => {
          blade.rotation.z = blade.userData.baseRotation + Math.sin(elapsed * 1.5 + index) * 0.12;
        });
      }
      pulseTime = Math.max(0, pulseTime * 0.92 - delta * 0.08);
      if (pulseTime <= 0.02) {
        this.setGlow(glowColor, glowIntensity);
      }
    },
  };
}

function createHelmet(redMaterial, goldMaterial, glowMaterialInstance) {
  const group = new THREE.Group();
  const cranium = createMesh(new THREE.BoxGeometry(0.7, 0.78, 0.6), redMaterial, [0, 0, 0]);
  const face = createMesh(new THREE.BoxGeometry(0.5, 0.58, 0.1), goldMaterial, [0, -0.02, 0.33]);
  const brow = createMesh(new THREE.BoxGeometry(0.42, 0.11, 0.06), goldMaterial, [0, 0.16, 0.35]);
  const jaw = createMesh(new THREE.BoxGeometry(0.44, 0.16, 0.22), goldMaterial, [0, -0.3, 0.24]);
  const eyeLeft = createMesh(new THREE.BoxGeometry(0.13, 0.05, 0.03), glowMaterialInstance, [0.11, 0.05, 0.37]);
  const eyeRight = createMesh(new THREE.BoxGeometry(0.13, 0.05, 0.03), glowMaterialInstance, [-0.11, 0.05, 0.37]);
  group.add(cranium, face, brow, jaw, eyeLeft, eyeRight);
  return { group, eyeLeft, eyeRight };
}

function createArmorArm(red, gold, steel, glow, side) {
  const group = new THREE.Group();
  const shoulder = new THREE.Group();
  group.add(shoulder);

  const shoulderCap = createMesh(new THREE.SphereGeometry(0.25, 18, 18), red, [0, -0.08, 0]);
  shoulderCap.scale.set(1.28, 1, 1.18);
  const upper = createMesh(new THREE.CapsuleGeometry(0.19, 0.78, 6, 12), red, [0, -0.48, 0]);
  const upperTrim = createMesh(new THREE.BoxGeometry(0.12, 0.44, 0.12), gold, [side * 0.17, -0.42, 0.18]);
  shoulder.add(shoulderCap, upper, upperTrim);

  const elbow = new THREE.Group();
  elbow.position.y = -0.99;
  shoulder.add(elbow);
  const elbowDisc = createMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 20), steel, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const forearm = createMesh(new THREE.CapsuleGeometry(0.18, 0.78, 6, 12), gold, [0, -0.42, 0.02]);
  const gauntlet = createMesh(new THREE.BoxGeometry(0.46, 0.6, 0.5), steel, [0, -0.76, 0.06]);
  elbow.add(elbowDisc, forearm, gauntlet);

  const wrist = new THREE.Group();
  wrist.position.set(0, -1.07, 0.08);
  elbow.add(wrist);
  const palm = createMesh(new THREE.BoxGeometry(0.48, 0.18, 0.52), red, [0, 0, 0]);
  const palmGlow = createMesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20),
    glow,
    [0, 0.06, 0.18],
    [Math.PI / 2, 0, 0]
  );
  wrist.add(palm, palmGlow);

  const fingers = [];
  [-0.15, -0.075, 0, 0.075, 0.15].forEach((offset, index) => {
    const finger = new THREE.Group();
    finger.position.set(offset, -0.02, 0.23);
    const segment = createMesh(
      new THREE.BoxGeometry(index === 0 ? 0.08 : 0.05, 0.17, 0.05),
      gold,
      [0, -0.08, 0]
    );
    finger.add(segment);
    wrist.add(finger);
    fingers.push(finger);
  });

  return {
    group,
    shoulder,
    elbow,
    palmGlow,
    tick(elapsed, direction) {
      shoulder.rotation.x = Math.sin(elapsed * 1.12 + direction) * 0.07;
      wrist.rotation.z = Math.sin(elapsed * 2.1 + direction) * 0.05;
      fingers.forEach((finger, index) => {
        finger.rotation.x = 0.34 + Math.sin(elapsed * 2.3 + index * 0.45) * 0.08;
      });
    },
  };
}

function createArmorLeg(red, gold, steel, glow, side) {
  const group = new THREE.Group();
  const hip = new THREE.Group();
  group.add(hip);
  hip.position.y = 0.28;

  const thigh = createMesh(new THREE.CapsuleGeometry(0.22, 0.98, 6, 12), red, [0, -0.6, 0]);
  const thighArmor = createMesh(new THREE.BoxGeometry(0.18, 0.44, 0.12), gold, [side * 0.18, -0.38, 0.18]);
  const thighGlow = createMesh(
    new THREE.BoxGeometry(0.1, 0.3, 0.04),
    glow,
    [side * 0.15, -0.56, 0.22]
  );
  hip.add(thigh, thighArmor, thighGlow);

  const knee = new THREE.Group();
  knee.position.y = -1.1;
  hip.add(knee);
  const kneeDisc = createMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 20), steel, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const shin = createMesh(new THREE.CapsuleGeometry(0.19, 0.92, 6, 12), gold, [0, -0.5, 0.02]);
  const calf = createMesh(new THREE.BoxGeometry(0.48, 0.86, 0.34), steel, [0, -0.56, -0.08]);
  const boot = createMesh(new THREE.BoxGeometry(0.46, 0.22, 0.78), red, [0, -1.04, 0.12]);
  knee.add(kneeDisc, shin, calf, boot);

  return {
    group,
    hip,
    thighGlow,
    tick(elapsed, direction) {
      hip.rotation.x = Math.sin(elapsed * 0.78 + direction * 0.55) * 0.03;
    },
  };
}

function createNanotechArray(glow) {
  const group = new THREE.Group();
  const offsets = [-1.9, -1.16, -0.44, 0.44, 1.16, 1.9];
  offsets.forEach((offset, index) => {
    const blade = createMesh(
      new THREE.BoxGeometry(0.18, 1.7 + (index % 2) * 0.2, 0.06),
      glow,
      [offset, 0.1 + Math.abs(offset) * 0.18, -0.1]
    );
    blade.position.z = -0.35 + Math.abs(offset) * 0.12;
    blade.rotation.x = 0.28 + Math.abs(offset) * 0.08;
    blade.rotation.z = offset * -0.12;
    blade.userData.baseRotation = blade.rotation.z;
    group.add(blade);
  });
  return group;
}

function createTechFloor(size, { accentColor = COLORS.cyan } = {}) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CircleGeometry(size, 96),
    new THREE.MeshBasicMaterial({
      color: 0x06111f,
      transparent: true,
      opacity: 0.94,
    })
  );
  base.rotation.x = -Math.PI / 2;
  group.add(base);

  const points = [];
  for (let index = -8; index <= 8; index += 1) {
    points.push(new THREE.Vector3(-size, 0.01, index * 0.56), new THREE.Vector3(size, 0.01, index * 0.56));
    points.push(new THREE.Vector3(index * 0.56, 0.01, -size), new THREE.Vector3(index * 0.56, 0.01, size));
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const grid = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.16,
    })
  );
  group.add(grid);

  const outerRing = createMesh(
    new THREE.TorusGeometry(size * 0.63, 0.03, 12, 64),
    glowMaterial(accentColor, 1.3),
    [0, 0.03, 0],
    [Math.PI / 2, 0, 0]
  );
  group.add(outerRing);
  return group;
}

function createVaultArches(radius, count) {
  const group = new THREE.Group();
  for (let index = 0; index < count; index += 1) {
    const holder = new THREE.Group();
    holder.rotation.y = (Math.PI * 2 * index) / count;
    const pillar = createMesh(
      new THREE.BoxGeometry(0.12, 2.4 + (index % 2) * 0.45, 0.12),
      armorMaterial(COLORS.steel, 0.44, 0.56),
      [radius, 1.4, 0]
    );
    const edge = createMesh(
      new THREE.BoxGeometry(0.04, 1.8, 0.04),
      glowMaterial(index % 2 ? COLORS.cyan : COLORS.gold, 1.8),
      [radius + 0.08, 1.4, 0.02]
    );
    holder.add(pillar, edge);
    group.add(holder);
  }
  return group;
}

function createCeilingLattice() {
  const group = new THREE.Group();
  group.position.y = 5.1;
  for (let index = 0; index < 3; index += 1) {
    const ring = createMesh(
      new THREE.TorusGeometry(1.9 + index * 0.55, 0.02, 10, 70),
      glowMaterial(index % 2 ? COLORS.cyan : COLORS.gold, 1.1),
      [0, 0, 0],
      [Math.PI / 2, index * 0.4, 0]
    );
    group.add(ring);
  }
  return group;
}

function createOrbiters(count, radius) {
  const group = new THREE.Group();
  for (let index = 0; index < count; index += 1) {
    const holder = new THREE.Group();
    holder.rotation.y = (Math.PI * 2 * index) / count;
    const mesh = createMesh(
      new THREE.IcosahedronGeometry(0.1, 0),
      glowMaterial(index % 2 ? COLORS.cyan : COLORS.gold, 2.1),
      [radius, 2.2 + Math.sin(index) * 0.4, 0]
    );
    holder.add(mesh);
    group.add(holder);
  }
  return group;
}

function createOrbitalRingStack() {
  const group = new THREE.Group();
  [1.2, 1.8, 2.5].forEach((radius, index) => {
    const ring = createMesh(
      new THREE.TorusGeometry(radius, 0.018 + index * 0.002, 10, 70),
      glowMaterial(index % 2 ? COLORS.cyan : COLORS.gold, 1.4),
      [0, 2.4 + index * 0.4, 0],
      [Math.PI / 2.2, index * 0.4, 0]
    );
    group.add(ring);
  });
  return group;
}

function createPulseCore() {
  return new THREE.Mesh(
    new THREE.CircleGeometry(1.2, 60),
    new THREE.MeshBasicMaterial({
      map: createRadialTexture(),
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
}

function createGlowPedestal(radius, color) {
  const group = new THREE.Group();
  const base = createMesh(
    new THREE.CylinderGeometry(radius, radius * 1.08, 0.26, 48),
    armorMaterial(COLORS.graphite, 0.24, 0.8),
    [0, 0, 0]
  );
  const rim = createMesh(
    new THREE.TorusGeometry(radius * 0.9, 0.05, 12, 60),
    glowMaterial(color, 1.4),
    [0, 0.14, 0],
    [Math.PI / 2, 0, 0]
  );
  group.add(base, rim);
  return group;
}

function createFloatingPanelRing() {
  const group = new THREE.Group();
  for (let index = 0; index < 8; index += 1) {
    const holder = new THREE.Group();
    holder.rotation.y = (Math.PI * 2 * index) / 8;
    const panel = createMesh(
      new THREE.BoxGeometry(0.14, 1.6, 0.06),
      glowMaterial(index % 2 ? COLORS.gold : COLORS.cyan, 1.1),
      [2.25, 2.6, 0]
    );
    panel.rotation.z = index % 2 ? 0.18 : -0.18;
    holder.add(panel);
    group.add(holder);
  }
  return group;
}

function createHaloArray(count, radius) {
  const group = new THREE.Group();
  for (let index = 0; index < count; index += 1) {
    const ring = createMesh(
      new THREE.TorusGeometry(radius + index * 0.24, 0.018, 10, 60),
      glowMaterial(index % 2 ? COLORS.cyan : COLORS.gold, 1.1),
      [0, 0, 0],
      [Math.PI / 2, index * 0.35, 0]
    );
    group.add(ring);
  }
  return group;
}

function createReferenceInstallation(variant) {
  switch (variant) {
    case "guard-pod":
      return createGuardPodInstallation();
    case "signal-bloom":
      return createSignalBloomInstallation();
    case "display-spine":
      return createDisplaySpineInstallation();
    case "archive-orb":
      return createArchiveOrbInstallation();
    case "corridor-grid":
    default:
      return createCorridorInstallation();
  }
}

function createCorridorInstallation() {
  const group = new THREE.Group();
  const pedestal = createGlowPedestal(1.15, COLORS.cyan);
  pedestal.scale.set(1, 0.6, 1);
  group.add(pedestal);

  const torso = new THREE.Group();
  torso.position.y = 1.5;
  torso.add(createMesh(new THREE.BoxGeometry(1.08, 1.18, 0.52), armorMaterial(COLORS.graphite, 0.36, 0.56)));
  torso.add(createMesh(new THREE.BoxGeometry(0.66, 0.66, 0.06), glowMaterial(COLORS.cyan, 1.6), [0, 0.06, 0.3]));
  group.add(torso);

  const rings = createHaloArray(3, 0.72);
  rings.position.y = 1.84;
  group.add(rings);

  const rails = new THREE.Group();
  for (let index = 0; index < 4; index += 1) {
    const rail = createMesh(
      new THREE.BoxGeometry(0.08, 2.2, 0.08),
      glowMaterial(index % 2 ? COLORS.cyan : COLORS.gold, 1.2),
      [-1.3 + index * 0.86, 1.5, -0.8 + Math.abs(index - 1.5) * 0.12]
    );
    rails.add(rail);
  }
  group.add(rails);

  let pulse = 0;
  return {
    group,
    pulse() {
      pulse = 1.4;
    },
    setMode(mode) {
      rings.children.forEach((ring, index) => {
        const color = mode === "combat" ? COLORS.gold : index % 2 ? COLORS.cyan : COLORS.gold;
        ring.material.color.setHex(color);
        ring.material.emissive.setHex(color);
      });
    },
    tick(elapsed, delta) {
      pulse = Math.max(0, pulse * 0.92 - delta * 0.05);
      torso.rotation.y = Math.sin(elapsed * 0.45) * 0.25;
      torso.position.y = 1.5 + Math.sin(elapsed * 1.4) * 0.08;
      rings.rotation.y = -elapsed * 0.48;
      rings.rotation.x = Math.sin(elapsed * 0.32) * 0.18;
      rails.rotation.y = elapsed * 0.1;
      rings.children.forEach((ring) => {
        ring.material.emissiveIntensity = 1.1 + pulse * 0.6;
      });
    },
  };
}

function createGuardPodInstallation() {
  const group = new THREE.Group();
  const body = createMark50Sentinel({ scale: 0.72, appendages: false, heroic: false });
  body.group.position.y = 0.25;
  body.group.rotation.y = Math.PI * 0.18;
  group.add(body.group);
  const canopy = createVaultArches(1.55, 5);
  group.add(canopy);
  return {
    group,
    setMode(mode) {
      body.setGlow(mode === "combat" ? COLORS.gold : COLORS.cyan, mode === "combat" ? 1.9 : 1.05);
    },
    tick(elapsed, delta) {
      body.group.rotation.y += (Math.PI * 0.18 + Math.sin(elapsed * 0.42) * 0.25 - body.group.rotation.y) * 0.04;
      body.tick(elapsed, delta);
      canopy.rotation.y = -elapsed * 0.08;
    },
  };
}

function createSignalBloomInstallation() {
  const group = new THREE.Group();
  const core = createMesh(new THREE.IcosahedronGeometry(0.48, 1), glowMaterial(COLORS.cyan, 1.9), [0, 1.45, 0]);
  group.add(core);

  const petals = new THREE.Group();
  for (let index = 0; index < 6; index += 1) {
    const holder = new THREE.Group();
    holder.rotation.y = (Math.PI * 2 * index) / 6;
    const petal = createMesh(
      new THREE.BoxGeometry(0.14, 1.2, 0.05),
      glowMaterial(index % 2 ? COLORS.cyan : COLORS.gold, 1.4),
      [0.75, 1.42, 0]
    );
    petal.rotation.z = 0.8;
    holder.add(petal);
    petals.add(holder);
  }
  group.add(petals);

  const waveRings = createHaloArray(4, 0.56);
  waveRings.position.y = 1.45;
  group.add(waveRings);

  return {
    group,
    setMode(mode) {
      const accent = mode === "combat" ? COLORS.gold : COLORS.cyan;
      core.material.color.setHex(accent);
      core.material.emissive.setHex(accent);
    },
    tick(elapsed) {
      core.rotation.y = elapsed * 0.44;
      core.position.y = 1.45 + Math.sin(elapsed * 1.6) * 0.08;
      petals.rotation.y = -elapsed * 0.32;
      petals.rotation.x = Math.sin(elapsed * 0.3) * 0.18;
      waveRings.rotation.z = elapsed * 0.25;
    },
  };
}

function createDisplaySpineInstallation() {
  const group = new THREE.Group();
  const spine = new THREE.Group();
  for (let index = 0; index < 6; index += 1) {
    const panel = createMesh(
      new THREE.BoxGeometry(0.95 - index * 0.08, 0.08, 0.34),
      armorMaterial(index % 2 ? COLORS.steel : COLORS.graphite, 0.5, 0.48),
      [0, 0.55 + index * 0.33, 0]
    );
    const accent = createMesh(
      new THREE.BoxGeometry(0.86 - index * 0.08, 0.02, 0.06),
      glowMaterial(index % 2 ? COLORS.gold : COLORS.cyan, 1.3),
      [0, 0.57 + index * 0.33, 0.18]
    );
    spine.add(panel, accent);
  }
  group.add(spine);

  const orbiters = createOrbiters(4, 1.45);
  orbiters.position.y = 1.55;
  group.add(orbiters);

  return {
    group,
    tick(elapsed) {
      spine.rotation.y = Math.sin(elapsed * 0.38) * 0.24;
      orbiters.rotation.y = -elapsed * 0.4;
    },
  };
}

function createArchiveOrbInstallation() {
  const group = new THREE.Group();
  const orb = createMesh(new THREE.SphereGeometry(0.56, 22, 22), glowMaterial(COLORS.gold, 1.8), [0, 1.48, 0]);
  group.add(orb);

  const rings = createHaloArray(5, 0.62);
  rings.position.y = 1.48;
  group.add(rings);

  const shards = new THREE.Group();
  for (let index = 0; index < 5; index += 1) {
    const holder = new THREE.Group();
    holder.rotation.y = (Math.PI * 2 * index) / 5;
    const shard = createMesh(
      new THREE.BoxGeometry(0.14, 0.74, 0.08),
      glowMaterial(index % 2 ? COLORS.cyan : COLORS.gold, 1.3),
      [1.26, 1.48, 0]
    );
    shard.rotation.z = 0.42;
    holder.add(shard);
    shards.add(holder);
  }
  group.add(shards);

  return {
    group,
    tick(elapsed) {
      orb.rotation.y = elapsed * 0.6;
      rings.rotation.y = -elapsed * 0.34;
      rings.rotation.x = Math.sin(elapsed * 0.3) * 0.18;
      shards.rotation.y = elapsed * 0.22;
    },
  };
}

function createMechanicalArm() {
  const root = new THREE.Group();
  root.position.set(0.3, 0, 0.1);

  const darkMetal = new THREE.MeshPhysicalMaterial({
    color: 0x19131a,
    metalness: 1,
    roughness: 0.28,
    clearcoat: 0.42,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.9,
  });

  const satinMetal = new THREE.MeshPhysicalMaterial({
    color: 0x5f6674,
    metalness: 1,
    roughness: 0.18,
    clearcoat: 0.18,
    envMapIntensity: 2.2,
  });

  const accentMetal = new THREE.MeshPhysicalMaterial({
    color: 0xc9a15b,
    metalness: 1,
    roughness: 0.16,
    envMapIntensity: 2.4,
    emissive: 0x2d1708,
  });

  const pedestal = new THREE.Group();
  root.add(pedestal);

  const baseCone = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.05, 1.55, 72), satinMetal));
  baseCone.position.y = 0.8;
  pedestal.add(baseCone);

  const baseCollar = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.2, 48), darkMetal));
  baseCollar.position.y = 1.58;
  pedestal.add(baseCollar);

  const neck = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.42, 48), accentMetal));
  neck.position.y = 1.82;
  pedestal.add(neck);

  const trimRing = shadowed(new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.055, 18, 84), accentMetal));
  trimRing.position.y = 1.28;
  trimRing.rotation.x = Math.PI / 2;
  pedestal.add(trimRing);

  const yawGroup = new THREE.Group();
  yawGroup.position.y = 1.96;
  pedestal.add(yawGroup);

  const planeAlign = new THREE.Group();
  planeAlign.rotation.y = -Math.PI / 2;
  yawGroup.add(planeAlign);

  const lowerMotor = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.5, 42), darkMetal));
  lowerMotor.rotation.z = Math.PI / 2;
  lowerMotor.position.y = 0.04;
  planeAlign.add(lowerMotor);

  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(0, 0.38, 0);
  planeAlign.add(shoulderPivot);

  const shoulderCap = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.4, 36), accentMetal));
  shoulderCap.rotation.z = Math.PI / 2;
  shoulderPivot.add(shoulderCap);

  const upperArm = new THREE.Group();
  shoulderPivot.add(upperArm);

  const upperLength = 2.2;
  const lowerLength = 1.9;

  const upperShell = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.34, upperLength - 0.68, 8, 28), darkMetal));
  upperShell.rotation.z = Math.PI / 2;
  upperShell.position.x = upperLength * 0.5;
  upperArm.add(upperShell);

  const upperBrace = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, upperLength - 0.45, 22), accentMetal));
  upperBrace.rotation.z = Math.PI / 2;
  upperBrace.position.set(upperLength * 0.5, -0.18, 0);
  upperArm.add(upperBrace);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.x = upperLength;
  upperArm.add(elbowPivot);

  const elbowDisc = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.42, 42), accentMetal));
  elbowDisc.rotation.z = Math.PI / 2;
  elbowPivot.add(elbowDisc);

  const lowerArm = new THREE.Group();
  elbowPivot.add(lowerArm);

  const lowerShell = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.24, lowerLength - 0.45, 8, 28), darkMetal));
  lowerShell.rotation.z = Math.PI / 2;
  lowerShell.position.x = lowerLength * 0.5;
  lowerArm.add(lowerShell);

  const lowerBrace = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, lowerLength - 0.28, 20), satinMetal));
  lowerBrace.rotation.z = Math.PI / 2;
  lowerBrace.position.set(lowerLength * 0.5, -0.12, 0);
  lowerArm.add(lowerBrace);

  const wristPivot = new THREE.Group();
  wristPivot.position.x = lowerLength;
  lowerArm.add(wristPivot);

  const wristDisc = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 30), darkMetal));
  wristDisc.rotation.z = Math.PI / 2;
  wristPivot.add(wristDisc);

  const wristBody = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.6, 6, 24), satinMetal));
  wristBody.rotation.z = Math.PI / 2;
  wristBody.position.x = 0.38;
  wristPivot.add(wristBody);

  const clawRoot = new THREE.Group();
  clawRoot.position.x = 0.72;
  wristPivot.add(clawRoot);

  const hexSocket = shadowed(
    new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 6, 1, true), accentMetal)
  );
  hexSocket.rotation.z = Math.PI / 2;
  clawRoot.add(hexSocket);

  const innerRing = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 10, 40), darkMetal));
  innerRing.rotation.y = Math.PI / 2;
  clawRoot.add(innerRing);

  const accentLight = shadowed(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.08, 18),
      glowMaterial(COLORS.cyan, 0.9)
    )
  );
  accentLight.position.set(0.18, 0, 0);
  accentLight.rotation.z = Math.PI / 2;
  clawRoot.add(accentLight);

  const fingerTop = createFinger(1, darkMetal, accentMetal);
  const fingerBottom = createFinger(-1, darkMetal, accentMetal);
  clawRoot.add(fingerTop, fingerBottom);

  return {
    root,
    yawGroup,
    shoulderPivot,
    elbowPivot,
    wristPivot,
    fingerTop,
    fingerBottom,
    upperLength,
    lowerLength,
    baseHeight: yawGroup.position.y + shoulderPivot.position.y,
    accentLight,
  };
}

function createFinger(direction, shellMaterial, detailMaterial) {
  const pivot = new THREE.Group();
  pivot.position.set(0.04, direction * 0.15, 0);

  const base = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.12), shellMaterial));
  base.position.x = 0.18;
  pivot.add(base);

  const knuckle = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 20), detailMaterial));
  knuckle.rotation.z = Math.PI / 2;
  pivot.add(knuckle);

  const tip = new THREE.Group();
  tip.position.x = 0.34;
  pivot.add(tip);

  const outerTip = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.1), shellMaterial));
  outerTip.position.set(0.12, direction * -0.075, 0);
  outerTip.rotation.z = direction * -0.88;
  tip.add(outerTip);

  const tipPad = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.09), detailMaterial));
  tipPad.position.set(0.25, direction * -0.17, 0);
  tipPad.rotation.z = direction * -0.88;
  tip.add(tipPad);

  return pivot;
}

function updateMechanicalArm({
  armRig,
  activeTarget,
  delta,
  elapsed,
  manualGrip,
  pulseHold,
}) {
  const shoulderBase = new THREE.Vector3(
    armRig.root.position.x,
    armRig.baseHeight + armRig.root.position.y,
    armRig.root.position.z
  );
  const dx = activeTarget.x - shoulderBase.x;
  const dz = activeTarget.z - shoulderBase.z;
  const dy = activeTarget.y - shoulderBase.y;

  const radial = Math.max(Math.hypot(dx, dz), 0.45);
  const maxReach = armRig.upperLength + armRig.lowerLength - 0.2;
  const reach = THREE.MathUtils.clamp(Math.hypot(radial, dy), 0.45, maxReach);
  const reachRatio = reach / maxReach;

  const yaw = Math.atan2(dx, dz);
  armRig.yawGroup.rotation.y = THREE.MathUtils.damp(armRig.yawGroup.rotation.y, yaw, 5.8, delta);

  const elbow =
    -Math.acos(
      THREE.MathUtils.clamp(
        (radial * radial + dy * dy - armRig.upperLength ** 2 - armRig.lowerLength ** 2) /
          (2 * armRig.upperLength * armRig.lowerLength),
        -0.98,
        0.98
      )
    );

  const shoulder =
    Math.atan2(dy, radial) -
    Math.atan2(
      armRig.lowerLength * Math.sin(elbow),
      armRig.upperLength + armRig.lowerLength * Math.cos(elbow)
    );

  const wristPitch = -(shoulder + elbow) * 0.78 - 0.24 + Math.sin(elapsed * 0.9) * 0.03;
  const gripGoal = pulseHold > 0.05 ? 1 : manualGrip;
  const openAngle = 0.46 - gripGoal * 0.32 + (1 - reachRatio) * 0.08;

  armRig.shoulderPivot.rotation.z = THREE.MathUtils.damp(
    armRig.shoulderPivot.rotation.z,
    shoulder,
    6.4,
    delta
  );
  armRig.elbowPivot.rotation.z = THREE.MathUtils.damp(
    armRig.elbowPivot.rotation.z,
    elbow,
    6.2,
    delta
  );
  armRig.wristPivot.rotation.z = THREE.MathUtils.damp(
    armRig.wristPivot.rotation.z,
    wristPitch,
    7.8,
    delta
  );

  armRig.fingerTop.rotation.z = THREE.MathUtils.damp(
    armRig.fingerTop.rotation.z,
    openAngle,
    8.5,
    delta
  );
  armRig.fingerBottom.rotation.z = THREE.MathUtils.damp(
    armRig.fingerBottom.rotation.z,
    -openAngle,
    8.5,
    delta
  );

  armRig.root.position.y = Math.sin(elapsed * 0.8) * 0.035;
}

function createRadialTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5
  );
  gradient.addColorStop(0, "rgba(255,255,255,0.65)");
  gradient.addColorStop(0.25, "rgba(180,190,215,0.28)");
  gradient.addColorStop(0.6, "rgba(70,75,90,0.08)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createMesh(geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  shadowed(mesh);
  return mesh;
}

function armorMaterial(color, metalness, roughness) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness,
    roughness,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28,
  });
}

function glowMaterial(color, emissiveIntensity) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity,
    toneMapped: false,
  });
}
