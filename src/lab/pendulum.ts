import type { Setup } from './pendulum-physics';

import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { simulate } from './pendulum-physics';

export type { Setup };
export type Settings = {
  a: Setup;
  b: Setup;
  compare: boolean;
  damping: number;
  forces: boolean;
  gravity: number;
  paused: boolean;
  slow: boolean;
  trail: boolean;
};
export type Sample = { angles: number[]; periods: number[]; time: number };

function makeArrow(color: string) {
  const arrow = new T.Group();
  const ink = new T.MeshBasicMaterial({
    color,
    depthTest: false,
    toneMapped: false,
  });
  const shaft = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 1), ink);
  const head = new T.Mesh(new T.ConeGeometry(0.023, 0.052, 24), ink);
  shaft.renderOrder = head.renderOrder = 5;
  arrow.add(shaft, head);
  return {
    arrow,
    set(force: number, rotation: number) {
      // 两种力共用同一压缩标尺，避免大质量时箭头超出实验台。
      const size = (0.34 * force) / (force + 1.3);
      arrow.visible = force > 0;
      arrow.rotation.z = rotation;
      shaft.scale.y = size;
      shaft.position.y = size / 2;
      head.position.y = size + 0.024;
    },
  };
}

function makeRig(model: T.Group, color: string) {
  const root = new T.Group();
  const swing = new T.Group();
  const frame = model.getObjectByName('Frame')?.clone();
  const source = model.getObjectByName('Bob');
  if (!frame || !(source instanceof T.Mesh)) {
    throw new Error('单摆模型缺少摆架或摆球');
  }
  const bob = source.clone();
  const groupMaterial = new T.MeshPhysicalMaterial({
    color,
    metalness: 0.47,
    roughness: 0.23,
    clearcoat: 0.75,
  });
  const string = new T.Mesh(
    new T.CylinderGeometry(0.004, 0.004, 1, 12),
    new T.MeshStandardMaterial({ color: 'midnightblue', roughness: 0.66 }),
  );
  swing.add(bob, string);
  root.add(frame, swing);
  root.traverse((node) => {
    if (node instanceof T.Mesh) {
      node.castShadow = node.receiveShadow = true;
    }
  });
  const forces = new T.Group();
  const weight = makeArrow('crimson');
  const tension = makeArrow('seagreen');
  forces.add(weight.arrow, tension.arrow);
  const points = new T.BufferAttribute(new Float32Array(180 * 3), 3);
  const path = new T.Line(
    new T.BufferGeometry().setAttribute('position', points),
    new T.LineBasicMaterial({ color, transparent: true, opacity: 0.85 }),
  );
  path.frustumCulled = false;
  root.add(forces, path);
  let count = 0;
  let lastTime = -1;
  function clear() {
    count = 0;
    lastTime = -1;
    path.geometry.setDrawRange(0, 0);
  }
  function draw(
    motion: ReturnType<typeof simulate>,
    setup: Setup,
    settings: Settings,
    time: number,
  ) {
    const { angle, velocity } = motion;
    const { length, mass } = setup;
    swing.rotation.z = angle;
    bob.position.y = -length;
    string.scale.y = length - 0.104;
    string.position.y = -string.scale.y / 2;
    const x = length * Math.sin(angle);
    const y = -length * Math.cos(angle);
    forces.visible = settings.forces;
    forces.position.set(x, y, 0.084);
    weight.set((mass / 1000) * settings.gravity, Math.PI);
    tension.set(
      (mass / 1000) *
        (settings.gravity * Math.cos(angle) + length * velocity ** 2),
      angle,
    );
    path.visible = settings.trail;
    if (!settings.trail) {
      clear();
    } else if (time - lastTime >= 1 / 90) {
      if (count === points.count) {
        points.array.copyWithin(0, 3);
        count--;
      }
      points.setXYZ(count++, x, y, 0);
      points.needsUpdate = true;
      path.geometry.setDrawRange(0, count);
      lastTime = time;
    }
  }
  return { bob, clear, draw, root, groupMaterial, copper: source.material };
}

export async function mountPendulum(
  host: HTMLElement,
  settings: Settings,
  sample: (s: Sample) => void,
  drag: (index: number, angle: number, released: boolean) => void,
) {
  const { scene: model } = await new GLTFLoader().loadAsync(
    '/models/pendulum.glb',
  );
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  host.append(canvas);
  const scene = new T.Scene();
  const room = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, 0.035);
  room.dispose();
  generator.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.74;
  const key = new T.DirectionalLight('floralwhite', 2.25);
  key.position.set(-2, 4, 2.8);
  key.target.position.y = -0.85;
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -2.6,
    right: 2.6,
    top: 2.6,
    bottom: -2.6,
    far: 12,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.002;
  key.shadow.bias = -0.00015;
  key.shadow.radius = 3;
  const rim = new T.DirectionalLight('lightsteelblue', 2.2);
  rim.position.set(3, 2, -3);
  const bench = new T.Mesh(
    new RoundedBoxGeometry(2.16, 0.072, 1.05, 4, 0.03),
    new T.MeshStandardMaterial({
      color: 'aliceblue',
      roughness: 0.46,
      metalness: 0.16,
    }),
  );
  bench.position.y = -1.756;
  bench.receiveShadow = true;
  const rigs = [
    makeRig(model, 'royalblue'),
    makeRig(model, 'darkorange'),
  ] as const;
  scene.add(key, key.target, rim, bench, ...rigs.map((rig) => rig.root));

  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 30);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minZoom = 0.55;
  controls.maxZoom = 3;
  controls.minPolarAngle = 0.6;
  controls.maxPolarAngle = Math.PI / 2;
  controls.minAzimuthAngle = -1.22;
  controls.maxAzimuthAngle = 1.22;
  function home() {
    camera.zoom = 1;
    controls.target.set(0, -0.81, 0);
    camera.position.set(0.62, 0.04, 6);
    camera.updateProjectionMatrix();
    controls.update();
  }
  function resize() {
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    const aspect = width / height;
    const top = Math.max(1.11, (settings.compare ? 2.22 : 1.18) / aspect);
    camera.top = top;
    camera.bottom = -top;
    camera.right = top * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  home();
  let time = 0;
  let previous = performance.now();
  let setups: Setup[];
  let motions: ReturnType<typeof simulate>[];
  function report() {
    sample({
      time,
      angles: motions.map((m) => T.MathUtils.radToDeg(m.angle)),
      periods: motions.map((m) => m.period),
    });
  }
  function reset(index = -1, angle = 0) {
    time = 0;
    previous = performance.now();
    setups = (settings.compare ? [settings.a, settings.b] : [settings.a]).map(
      (s, i) => ({ ...s, angle: i === index ? angle : s.angle }),
    );
    motions = setups.map((s) =>
      simulate(s, settings.gravity, settings.damping),
    );
    rigs.forEach((rig) => rig.clear());
    report();
  }
  function restart() {
    rigs[0].bob.material = settings.compare ? rigs[0].groupMaterial : rigs[0].copper;
    rigs[1].bob.material = rigs[1].groupMaterial;
    rigs[0].root.position.x = settings.compare ? -1 : 0;
    rigs[1].root.position.x = 1;
    rigs[1].root.visible = settings.compare;
    bench.scale.x = settings.compare ? 1.92 : 1;
    resize();
    reset();
  }
  restart();

  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const plane = new T.Plane(new T.Vector3(0, 0, 1));
  const point = new T.Vector3();
  let held:
    undefined | { angle: number; id: number; index: number; offset: number };
  function aim(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height,
    );
    ray.setFromCamera(pointer, camera);
    ray.ray.intersectPlane(plane, point);
  }
  function pick() {
    return rigs.findIndex(
      ({ root, bob }) => root.visible && ray.intersectObject(bob).length > 0,
    );
  }
  function pointerAngle(index: number) {
    const rig = index === 0 ? rigs[0] : rigs[1];
    return T.MathUtils.radToDeg(
      Math.atan2(point.x - rig.root.position.x, -point.y),
    );
  }
  function down(event: PointerEvent) {
    if (held || event.button !== 0 || !event.isPrimary) {
      return;
    }
    aim(event);
    const index = pick();
    const motion = motions[index];
    if (!motion) {
      return;
    }
    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
    const angle = T.MathUtils.radToDeg(motion.angle);
    held = {
      angle,
      id: event.pointerId,
      index,
      offset: angle - pointerAngle(index),
    };
    drag(index, angle, false);
    reset(index, angle);
  }
  function move(event: PointerEvent) {
    aim(event);
    if (!held) {
      canvas.style.cursor = pick() < 0 ? 'default' : 'grab';
    } else if (held.id === event.pointerId) {
      const { index, offset } = held;
      held.angle = T.MathUtils.clamp(pointerAngle(index) + offset, -30, 30);
      drag(index, held.angle, false);
      reset(index, held.angle);
    }
  }
  function up(event: PointerEvent) {
    if (!held || held.id !== event.pointerId) {
      return;
    }
    const { angle, index } = held;
    held = undefined;
    controls.enabled = true;
    canvas.style.cursor = 'grab';
    previous = performance.now();
    drag(index, angle, true);
  }
  canvas.addEventListener('pointerdown', down, true);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  renderer.setAnimationLoop((now) => {
    const dt =
      T.MathUtils.clamp((now - previous) / 1000, 0, 0.1) *
      (settings.slow ? 0.25 : 1);
    previous = now;
    if (!held && !settings.paused && dt > 0) {
      time += dt;
      motions.forEach((m) => m.advance(dt));
      report();
    }
    rigs.forEach((rig, i) => {
      const motion = motions[i];
      const setup = setups[i];
      if (motion && setup) {
        rig.draw(motion, setup, settings, time);
      }
    });
    renderer.render(scene, camera);
  });
  return {
    restart,
    home,
    zoom(factor: number) {
      camera.zoom = T.MathUtils.clamp(
        camera.zoom * factor,
        controls.minZoom,
        controls.maxZoom,
      );
      camera.updateProjectionMatrix();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', down, true);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('lostpointercapture', up);
      controls.dispose();
      const resources = new Set<T.BufferGeometry | T.Material>();
      for (const tree of [scene, model]) {
        tree.traverse((node) => {
          if (node instanceof T.Mesh || node instanceof T.Line) {
            resources.add(node.geometry);
            for (const material of [node.material].flat()) {
              resources.add(material);
            }
          }
        });
      }
      resources.add(rigs[0].groupMaterial);
      resources.forEach((resource) => resource.dispose());
      key.shadow.dispose();
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
