<script setup lang="ts">
import type { Acoustics } from './acoustics/model';
import type { Burette } from './burette/model';
import type { Calorimeter } from './calorimeter/model';
import type { Desk as ColorTest } from './colorimetry/model';
import type { Flight } from './colorimetry/use-colorimetry';
import type { Corrosion } from './corrosion/model';
import type { Drop } from './drop/model';
import type { Cell } from './electrochem/model';
import type { Flask } from './flask/model';
import type { Animate } from './geometry';
import type { Impact } from './impact/model';
import type { Kinetics } from './kinetics/model';
import type { Rail } from './optics/model';
import type { Overflow } from './overflow/model';
import type { Ray } from './ray/model';
import type { Reading } from './salt/model';
import type { Spring } from './spring/model';
import type { Probe } from './thermometer/model';
import type { Tape } from './ticker/model';
import type { Weighing } from './weigh/model';
import type { Inquiry } from './workshop/inquiry';
import type { CameraView } from './workshop/lesson-log';

import { onMounted, onUnmounted, ref, watch } from 'vue';

import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { acousticsScene } from './acoustics/scene';
import { buretteScene } from './burette/scene';
import { calorimeterScene } from './calorimeter/scene';
import { colorScene } from './colorimetry/scene';
import { corrosionScene } from './corrosion/scene';
import { dropScene } from './drop/scene';
import { cellScene } from './electrochem/scene';
import { flaskScene } from './flask/scene';
import { release } from './geometry';
import { finishModel, lightBox, seniorModel } from './guide/studio';
import { humanities } from './humanities';
import { impactScene } from './impact/scene';
import { kineticsScene } from './kinetics/scene';
import { opticalScene } from './optics/scene';
import { overflowScene } from './overflow/scene';
import { rayScene } from './ray/scene';
import { saltCloseup } from './salt/closeup';
import { science } from './science';
import { springScene } from './spring/scene';
import { thermometerScene } from './thermometer/scene';
import { tickerScene } from './ticker/scene';
import { scaleScene } from './weigh/scene';

const props = defineProps<{
  acoustics?: Acoustics;
  acousticsPhase?: number;
  burette?: Burette;
  calorimeter?: Calorimeter;
  calorimeterPhase?: number;
  cell?: Cell;
  cellPhase?: number;
  colorTest?: ColorTest;
  corrosion?: Corrosion;
  drop?: Drop;
  dropPhase?: number;
  flask?: Flask;
  flight?: Flight;
  hero?: boolean;
  impact?: Impact;
  impactPhase?: number;
  inquiry?: Inquiry;
  kinetics?: Kinetics;
  kineticsPhase?: number;
  paused?: boolean;
  probe?: Probe;
  rail?: Rail;
  ray?: Ray;
  rustPhase?: number;
  sample?: Reading;
  scale?: Weighing;
  scene: string;
  second?: number;
  spring?: Spring;
  stretch?: number;
  tank?: Overflow;
  tape?: Tape;
  tapePhase?: number;
  value: number;
}>();
const emit = defineEmits<{ unavailable: [] }>();
const container = ref<HTMLDivElement>();
const unsupported = ref(false);
const camera = new T.OrthographicCamera(-5, 5, 3, -3, 0.1, 100);
camera.position.set(0, 0, 18);
const world = new T.Scene();
const group = new T.Group();
const sun = new T.DirectionalLight(0xfffbef, 2.05);
sun.position.set(-4, 7, 5);
const rim = new T.DirectionalLight(0xb8eaff, 1.6);
rim.position.set(3, 2, -3);
world.add(group, sun, rim, new T.HemisphereLight(0xf1f7ff, 0xb7c5e9, 1.75));
let controls: OrbitControls | undefined;
let renderer: T.WebGLRenderer | undefined;
let studio: T.CubeTexture | undefined;
let motion: Animate | void;
let frame = 0;
let seconds = 0;
let last = 0;
let baseAngle = 0;
let resize: ResizeObserver;
let tankModel: ReturnType<typeof overflowScene> | undefined;
let buretteModel: ReturnType<typeof buretteScene> | undefined;
let updateSpring: ReturnType<typeof springScene> | undefined;
let updateColors: ReturnType<typeof colorScene> | undefined;
let updateCell: ReturnType<typeof cellScene> | undefined;
let updateImpact: ReturnType<typeof impactScene> | undefined;
let updateAcoustics: ReturnType<typeof acousticsScene> | undefined;
let updateCalorimeter: ReturnType<typeof calorimeterScene> | undefined;
let updateDrop: ReturnType<typeof dropScene> | undefined;
let updateKinetics: ReturnType<typeof kineticsScene> | undefined;
let updateTape: ReturnType<typeof tickerScene> | undefined;
let updateRust: ReturnType<typeof corrosionScene> | undefined;
let updateRay: ReturnType<typeof rayScene> | undefined;
let updateProbe: ReturnType<typeof thermometerScene> | undefined;
let flowFrame = 0;
const dispensing = ref(false);

function drawFlow(now: number) {
  dispensing.value = !!buretteModel?.animate(now);
  if (tankModel?.animate(now) || dispensing.value) {
    flowFrame = requestAnimationFrame(drawFlow);
  }
  draw();
}

function rebuild() {
  cancelAnimationFrame(flowFrame);
  if (props.cell && updateCell) {
    updateCell(props.cell, props.cellPhase);
    draw();
    return;
  }
  updateCell = undefined;
  if (props.impact && updateImpact) {
    updateImpact(props.impact, props.impactPhase);
    draw();
    return;
  }
  updateImpact = undefined;
  if (props.acoustics && updateAcoustics) {
    updateAcoustics(props.acoustics, props.acousticsPhase);
    draw();
    return;
  }
  updateAcoustics = undefined;
  if (props.calorimeter && updateCalorimeter) {
    updateCalorimeter(props.calorimeter, props.calorimeterPhase);
    draw();
    return;
  }
  updateCalorimeter = undefined;
  if (props.drop && updateDrop) {
    updateDrop(props.drop, props.dropPhase);
    draw();
    return;
  }
  updateDrop = undefined;
  if (props.kinetics && updateKinetics) {
    updateKinetics(props.kinetics, props.kineticsPhase);
    draw();
    return;
  }
  updateKinetics = undefined;
  if (props.tape && updateTape) {
    updateTape(props.tape, props.tapePhase);
    draw();
    return;
  }
  updateTape = undefined;
  if (props.corrosion && updateRust) {
    updateRust(props.corrosion, props.rustPhase);
    draw();
    return;
  }
  updateRust = undefined;
  if (props.ray && updateRay) {
    updateRay(props.ray);
    draw();
    return;
  }
  updateRay = undefined;
  if (props.colorTest && updateColors) {
    updateColors(props.colorTest, props.flight);
    draw();
    return;
  }
  updateColors = undefined;
  if (props.spring && updateSpring) {
    updateSpring(props.spring, props.stretch ?? 0);
    draw();
    return;
  }
  updateSpring = undefined;
  if (props.burette && buretteModel) {
    const now = performance.now();
    buretteModel.update(props.burette, now);
    drawFlow(now);
    return;
  }
  buretteModel = undefined;
  dispensing.value = false;
  if (props.probe && updateProbe) {
    updateProbe(props.probe);
    draw();
    return;
  }
  updateProbe = undefined;
  if (props.tank && tankModel) {
    const now = performance.now();
    tankModel.update(props.tank, now);
    drawFlow(now);
    return;
  }
  tankModel = undefined;
  release(group);
  group.clear();
  group.position.set(0, 0, 0);
  group.rotation.set(0, 0, 0);
  group.scale.setScalar(1);
  if (props.cell) {
    motion = undefined;
    updateCell = cellScene(group);
    updateCell(props.cell, props.cellPhase);
  } else if (props.impact) {
    motion = undefined;
    updateImpact = impactScene(group);
    updateImpact(props.impact, props.impactPhase);
  } else if (props.acoustics) {
    motion = undefined;
    updateAcoustics = acousticsScene(group);
    updateAcoustics(props.acoustics, props.acousticsPhase);
  } else if (props.calorimeter) {
    motion = undefined;
    updateCalorimeter = calorimeterScene(group);
    updateCalorimeter(props.calorimeter, props.calorimeterPhase);
  } else if (props.drop) {
    motion = undefined;
    updateDrop = dropScene(group);
    updateDrop(props.drop, props.dropPhase);
  } else if (props.kinetics) {
    motion = undefined;
    updateKinetics = kineticsScene(group);
    updateKinetics(props.kinetics, props.kineticsPhase);
  } else if (props.tape) {
    motion = undefined;
    updateTape = tickerScene(group);
    updateTape(props.tape, props.tapePhase);
  } else if (props.corrosion) {
    motion = undefined;
    updateRust = corrosionScene(group);
    updateRust(props.corrosion, props.rustPhase);
  } else if (props.ray) {
    motion = undefined;
    updateRay = rayScene(group);
    updateRay(props.ray);
  } else if (props.colorTest) {
    motion = undefined;
    updateColors = colorScene(group);
    updateColors(props.colorTest, props.flight);
  } else if (props.spring) {
    motion = undefined;
    updateSpring = springScene(group);
    updateSpring(props.spring, props.stretch ?? 0);
  } else if (props.burette) {
    motion = undefined;
    buretteModel = buretteScene(group);
    const now = performance.now();
    buretteModel.update(props.burette, now);
    buretteModel.animate(now);
  } else if (props.probe) {
    motion = undefined;
    updateProbe = thermometerScene(group);
    updateProbe(props.probe);
  } else if (props.tank) {
    motion = undefined;
    tankModel = overflowScene(group);
    const now = performance.now();
    tankModel.update(props.tank, now);
    tankModel.animate(now);
  } else if (props.scale) {
    motion = undefined;
    scaleScene(group, props.scale);
  } else if (props.flask) {
    motion = undefined;
    flaskScene(group, props.flask);
  } else if (props.rail) {
    motion = undefined;
    opticalScene(group, props.rail);
  } else if (props.sample) {
    motion = undefined;
    saltCloseup(group, props.sample);
  } else {
    motion = science(
      props.scene,
      group,
      props.value,
      props.inquiry,
      props.second,
    );
    humanities(props.scene, group, props.value, props.inquiry);
  }
  const shaded = !props.hero && seniorModel(props.scene);
  sun.castShadow = shaded;
  if (renderer) {
    renderer.shadowMap.enabled = shaded;
  }
  if (shaded) {
    studio ??= lightBox();
    finishModel(group, studio);
  }
  baseAngle = group.rotation.y;
  seconds = 0;
  draw();
}
function draw() {
  if (!renderer) {
    return;
  }
  motion?.(props.inquiry?.elapsed ?? seconds);
  if (props.inquiry && ['methane', 'water'].includes(props.scene)) {
    group.rotation.set(props.inquiry.pitch, props.inquiry.yaw, 0);
  }
  if (props.hero) {
    group.rotation.y = baseAngle + Math.sin(seconds * 0.55) * 0.12;
    group.position.y = 0.04 + Math.sin(seconds * 0.91) * 0.08;
  }
  renderer.render(world, camera);
}
function tick(time: number) {
  frame = requestAnimationFrame(tick);
  if (props.paused || document.hidden) {
    last = time;
    return;
  }
  if (time - last < 32) {
    return;
  }
  if (last > 0) {
    seconds += (time - last) / 1000;
  }
  last = time;
  if (props.hero || motion) {
    draw();
  }
}
function fit() {
  if (!renderer || !container.value) {
    return;
  }
  const { clientWidth: w, clientHeight: h } = container.value;
  if (!w || !h) {
    return;
  }
  const aspect = w / h;
  let half = props.hero
    ? Math.max(2.72, 3.24 / aspect)
    : Math.max(3.72, 4.66 / aspect);
  if (props.impact) {
    half = Math.max(3.38, 6.68 / aspect);
  }
  if (props.acoustics) {
    half = Math.max(3.38, 6.68 / aspect);
  }
  if (props.calorimeter) {
    half = Math.max(3.38, 6.68 / aspect);
  }
  if (props.drop) {
    half = Math.max(3.38, 6.68 / aspect);
  }
  if (props.kinetics) {
    half = Math.max(3.38, 6.68 / aspect);
  }
  if (props.tape) {
    half = Math.max(3.38, 6.68 / aspect);
  }
  if (props.rail) {
    half = Math.max(3.65, 6.7 / aspect);
  }
  camera.left = -half * aspect;
  camera.right = half * aspect;
  camera.top = half;
  camera.bottom = -half;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  draw();
}
function reset() {
  seconds = 0;
  controls?.reset();
  draw();
}
function zoom(factor: number) {
  camera.zoom = T.MathUtils.clamp(camera.zoom * factor, 0.45, 3.6);
  camera.updateProjectionMatrix();
  draw();
}
function rotate() {
  const { x, z } = camera.position;
  camera.position.x = x * Math.cos(0.4) + z * Math.sin(0.4);
  camera.position.z = z * Math.cos(0.4) - x * Math.sin(0.4);
  controls?.update();
  draw();
}

function snapshot(): CameraView {
  // WebGL 默认不保留上一帧，截取前同步绘制一次。
  draw();
  return { position: camera.position.toArray(), zoom: camera.zoom };
}
function restore(view: CameraView) {
  camera.position.fromArray(view.position);
  camera.zoom = view.zoom;
  camera.updateProjectionMatrix();
  controls?.update();
  draw();
}
defineExpose({ reset, zoom, rotate, snapshot, restore, dispensing });
watch(
  () => [
    props.value,
    props.second,
    props.scene,
    props.probe,
    props.spring,
    props.colorTest,
    props.ray,
    props.cell,
    props.cellPhase,
    props.impact,
    props.impactPhase,
    props.acoustics,
    props.acousticsPhase,
    props.calorimeter,
    props.calorimeterPhase,
    props.drop,
    props.dropPhase,
    props.kinetics,
    props.kineticsPhase,
    props.tape,
    props.tapePhase,
    props.corrosion,
    props.rustPhase,
    props.flight,
    props.stretch,
    props.burette,
    props.flask,
    props.scale,
    props.rail,
    props.tank,
    props.sample,
    props.inquiry?.second,
    props.inquiry?.pick,
    props.inquiry?.text,
    props.inquiry?.answer,
    props.inquiry?.angle,
  ],
  rebuild,
);
watch(
  () => [props.inquiry?.elapsed, props.inquiry?.yaw, props.inquiry?.pitch],
  draw,
);
onMounted(() => {
  const target = container.value;
  if (!target) {
    return;
  }
  try {
    renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch {
    unsupported.value = true;
    emit('unavailable');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0004;
  sun.shadow.intensity = 0.38;
  target.append(renderer.domElement);
  if (!props.hero) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minZoom = 0.45;
    controls.maxZoom = 3.6;
    controls.addEventListener('change', draw);
  }
  rebuild();
  fit();
  resize = new ResizeObserver(fit);
  resize.observe(target);
  if (!props.inquiry && (props.hero || motion)) {
    frame = requestAnimationFrame(tick);
  }
});
onUnmounted(() => {
  cancelAnimationFrame(frame);
  cancelAnimationFrame(flowFrame);
  resize?.disconnect();
  controls?.dispose();
  release(group);
  sun.shadow.dispose();
  studio?.dispose();
  renderer?.dispose();
  renderer?.forceContextLoss();
});
</script>
<template>
  <div ref="container" class="model" :class="{ interactive: !hero }">
    <template
      v-if="
        unsupported &&
        !inquiry &&
        !sample &&
        !rail &&
        !tank &&
        !flask &&
        !scale &&
        !probe &&
        !burette &&
        !spring &&
        !colorTest &&
        !cell &&
        !impact &&
        !acoustics &&
        !calorimeter &&
        !drop &&
        !kinetics &&
        !tape &&
        !corrosion &&
        !ray
      "
    >
      <img :src="`/models/${scene}.webp`" alt="模型预览" />
      <span v-if="!hero">浏览器未启用 WebGL 2，当前展示静态预览</span>
    </template>
  </div>
</template>
<style scoped>
.model {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}

.interactive {
  cursor: grab;
}

.interactive:active {
  cursor: grabbing;
}

.model img {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.model span {
  position: absolute;
  bottom: 12%;
  padding: 8px 12px;
  font-size: 14px;
  color: var(--ink);
  background: var(--paper);
  border-radius: var(--corner);
}
</style>
