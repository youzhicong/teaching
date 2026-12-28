<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { FixedAxis, Source, Submission } from '../course/plot/data';
import type { Goal } from '../wiring/board';
import type { Estimate } from '../wiring/reading';
import type { Side } from './apparatus';
import type { Experiment } from './experiment';
import type { Trial } from './lesson-log';

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onDeactivated,
  ref,
  watch,
} from 'vue';

import { Icon } from '@iconify/vue';
import { useEventListener } from '@vueuse/core';

import {
  getClipboardImageFiles,
  isEditingText,
} from '../../utils/file/clipboard-images';
import AcousticsBench from '../acoustics/bench.vue';
import AcousticsControls from '../acoustics/controls.vue';
import AcousticsFeedback from '../acoustics/feedback.vue';
import {
  reading as acousticsReading,
  ready as acousticsReady,
  stamp as acousticsStamp,
  tasks as soundDeskTasks,
} from '../acoustics/model';
import { acousticsColumns, acousticsSummary } from '../acoustics/record';
import { useAcoustics } from '../acoustics/use-acoustics';
import BeamBench from '../beam/bench.vue';
import BuretteBench from '../burette/bench.vue';
import BuretteControls from '../burette/controls.vue';
import BuretteFeedback from '../burette/feedback.vue';
import { tasks as buretteTasks, read as readBurette } from '../burette/model';
import { buretteColumns, buretteSummary } from '../burette/record';
import { useBurette } from '../burette/use-burette';
import CalorimeterBench from '../calorimeter/bench.vue';
import CalorimeterControls from '../calorimeter/controls.vue';
import CalorimeterFeedback from '../calorimeter/feedback.vue';
import {
  reading as calorimeterReading,
  ready as calorimeterReady,
  stamp as calorimeterStamp,
  tasks as heatDeskTasks,
} from '../calorimeter/model';
import { calorimeterColumns, calorimeterSummary } from '../calorimeter/record';
import { useCalorimeter } from '../calorimeter/use-calorimeter';
import CapacitorBench from '../capacitor/bench.vue';
import CapillaryBench from '../capillary/bench.vue';
import CarbonBench from '../carbon/bench.vue';
import ColorBench from '../colorimetry/bench.vue';
import ColorControls from '../colorimetry/controls.vue';
import ColorFeedback from '../colorimetry/feedback.vue';
import {
  tasks as colorTasks,
  label as cupLabel,
  tested,
} from '../colorimetry/model';
import { colorColumns, colorSummary } from '../colorimetry/record';
import { useColorimetry } from '../colorimetry/use-colorimetry';
import ConductivityBench from '../conductivity/bench.vue';
import RustBench from '../corrosion/bench.vue';
import RustControls from '../corrosion/controls.vue';
import RustFeedback from '../corrosion/feedback.vue';
import { tasks as rustTasks } from '../corrosion/model';
import { corrosionColumns, corrosionSummary } from '../corrosion/record';
import { useCorrosion } from '../corrosion/use-corrosion';
import { topics } from '../course/catalog';
import CourseControls from '../course/controls.vue';
import CourseDesk from '../course/desk.vue';
import ClassGraph from '../course/plot/class-graph.vue';
import { plotColumns, seriesFor } from '../course/plot/data';
import PlotEntry from '../course/plot/entry.vue';
import { shown } from '../course/topic';
import CylinderBench from '../cylinder/bench.vue';
import CylinderControls from '../cylinder/controls.vue';
import CylinderFeedback from '../cylinder/feedback.vue';
import { liquidQuestions } from '../cylinder/model';
import DilutionBench from '../dilution/bench.vue';
import DipoleBench from '../dipole/bench.vue';
import DropBench from '../drop/bench.vue';
import DropControls from '../drop/controls.vue';
import DropFeedback from '../drop/feedback.vue';
import {
  tasks as dropDeskTasks,
  ready as dropReady,
  stamp as dropStamp,
} from '../drop/model';
import {
  dropColumns,
  reading as dropReading,
  dropSummary,
} from '../drop/record';
import { useDrop } from '../drop/use-drop';
import CellBench from '../electrochem/bench.vue';
import CellControls from '../electrochem/controls.vue';
import CellFeedback from '../electrochem/feedback.vue';
import { ready as cellReady, tasks as ecTasks } from '../electrochem/model';
import { cellColumns, cellSummary } from '../electrochem/record';
import { useCell } from '../electrochem/use-cell';
import EquilibriumBench from '../equilibrium/bench.vue';
import FilmBench from '../film/bench.vue';
import FlameBench from '../flame/bench.vue';
import FlaskBench from '../flask/bench.vue';
import FlaskControls from '../flask/controls.vue';
import FlaskFeedback from '../flask/feedback.vue';
import {
  fixed as flaskNumber,
  tasks as flaskTasks,
  sight,
} from '../flask/model';
import { basicColumns, flaskColumns, flaskSummary } from '../flask/record';
import { useFlask } from '../flask/use-flask';
import FringeBench from '../fringes/bench.vue';
import GasBench from '../gas/bench.vue';
import { icons } from '../icons';
import ImpactBench from '../impact/bench.vue';
import ImpactControls from '../impact/controls.vue';
import ImpactFeedback from '../impact/feedback.vue';
import {
  tasks as duoTasks,
  ready as impactReady,
  seconds as impactSeconds,
} from '../impact/model';
import { impactColumns, impactSummary } from '../impact/record';
import { useImpact } from '../impact/use-impact';
import InductionBench from '../induction/bench.vue';
import InvestigationBench from '../investigate/bench.vue';
import IsomersBench from '../isomers/bench.vue';
import KineticsBench from '../kinetics/bench.vue';
import KineticsControls from '../kinetics/controls.vue';
import KineticsFeedback from '../kinetics/feedback.vue';
import {
  ready as kineticsReady,
  stamp as kineticsStamp,
  tasks as rateDeskTasks,
} from '../kinetics/model';
import { kineticsColumns, kineticsSummary } from '../kinetics/record';
import { useKinetics } from '../kinetics/use-kinetics';
import LatticeBench from '../lattice/bench.vue';
import { activities } from '../lessons';
import { mistakeColumns } from '../mistakes/catalog';
import MistakeComparison from '../mistakes/comparison.vue';
import MistakeControls from '../mistakes/controls.vue';
import Instrument from '../mistakes/instrument.vue';
import PracticeControls from '../mistakes/practice-controls.vue';
import { useMistakes } from '../mistakes/use-mistakes';
import OpticalBench from '../optics/bench.vue';
import OpticalControls from '../optics/controls.vue';
import OpticalFeedback from '../optics/feedback.vue';
import { exercises as opticalTasks } from '../optics/model';
import { focalSummary, railColumns } from '../optics/record';
import { useRail } from '../optics/use-rail';
import OrbitBench from '../orbit/bench.vue';
import OverflowBench from '../overflow/bench.vue';
import OverflowControls from '../overflow/controls.vue';
import OverflowFeedback from '../overflow/feedback.vue';
import {
  newtons,
  read as readTank,
  number as tankNumber,
  tasks as tankTasks,
} from '../overflow/model';
import { tankColumns, tankSummary } from '../overflow/record';
import { useOverflow } from '../overflow/use-overflow';
import PhotoelectricBench from '../photoelectric/bench.vue';
import PolarizationBench from '../polarization/bench.vue';
import PotentialBench from '../potential/bench.vue';
import PracticeBoard from '../practice/board.vue';
import PrecipitationBench from '../precipitation/bench.vue';
import RayBench from '../ray/bench.vue';
import RayControls from '../ray/controls.vue';
import RayFeedback from '../ray/feedback.vue';
import { medium as rayMedium, tasks as rayTasks } from '../ray/model';
import { rayColumns, raySummary } from '../ray/record';
import { useRay } from '../ray/use-ray';
import RulerBench from '../ruler/bench.vue';
import SaltBench from '../salt/bench.vue';
import SaltControls from '../salt/controls.vue';
import { grams, prompts as saltPrompts } from '../salt/model';
import {
  checkAnswer,
  rateHint,
  analysis as saltAnalysis,
  saltColumns,
  status as saltStatus,
} from '../salt/record';
import { useSalt } from '../salt/use-salt';
import SpringBench from '../spring/bench.vue';
import SpringControls from '../spring/controls.vue';
import SpringFeedback from '../spring/feedback.vue';
import {
  instrument,
  read as readSpring,
  tasks as springTasks,
} from '../spring/model';
import { springColumns, springSummary } from '../spring/record';
import { useSpring } from '../spring/use-spring';
import ProbeBench from '../thermometer/bench.vue';
import ProbeControls from '../thermometer/controls.vue';
import ProbeFeedback from '../thermometer/feedback.vue';
import { tasks as probeTasks, timeText } from '../thermometer/model';
import { probeColumns, probeSummary } from '../thermometer/record';
import { useThermometer } from '../thermometer/use-thermometer';
import TapeBench from '../ticker/bench.vue';
import TapeControls from '../ticker/controls.vue';
import TapeFeedback from '../ticker/feedback.vue';
import {
  ready as tapeReady,
  seconds as tapeSeconds,
  tasks as tickerTasks,
} from '../ticker/model';
import { tapeColumns, tapeSummary } from '../ticker/record';
import { useTicker } from '../ticker/use-ticker';
import TransformerBench from '../transformer/bench.vue';
import TyndallBench from '../tyndall/bench.vue';
import Viewer from '../viewer.vue';
import ScaleBench from '../weigh/bench.vue';
import ScaleControls from '../weigh/controls.vue';
import ScaleFeedback from '../weigh/feedback.vue';
import {
  canRead as canReadScale,
  read as readScale,
  direction as scaleDirection,
  tasks as scaleTasks,
} from '../weigh/model';
import { measurementColumns, scaleSummary } from '../weigh/record';
import { useWeigh } from '../weigh/use-weigh';
import WiringBench from '../wiring/bench.vue';
import { goals } from '../wiring/board';
import WiringControls from '../wiring/controls.vue';
import Dials from '../wiring/dials.vue';
import { dials, freshEstimate } from '../wiring/reading';
import { circuitColumns } from '../wiring/record';
import { useWiring } from '../wiring/use-wiring';
import {
  detach,
  hang,
  initialBench,
  marks,
  readings,
  spacing,
} from './apparatus';
import ApparatusView from './apparatus.vue';
import { capture } from './capture';
import CaptureRegion from './capture-region.vue';
import Chalk from './chalk.vue';
import CultureBench from './culture-bench.vue';
import { canRecord, choicesFor, initialInquiry, plans } from './inquiry';
import InquiryTools from './inquiry-tools.vue';
import { downloadLesson, entryData, saveTable } from './lesson-log';
import { lessonReport } from './lesson-report';
import NumberControl from './number-control.vue';
import {
  describeModel,
  directionLabels,
  measuredSection,
  moveModel,
} from './observation';
import PairedTrials from './paired-trials.vue';
import PictureReview from './picture-review.vue';
import ResponseWall from './response-wall.vue';
import { useResponses } from './responses';
import ScienceBench from './science-bench.vue';
import Stage from './stage.vue';
import { useBenchCapture } from './use-bench-capture';
import { useLessonLog } from './use-lesson-log';

const props = defineProps<{
  lesson: Lesson;
  offline?: boolean;
  startInvestigation?: boolean;
}>();
defineEmits<{ back: []; practice: [] }>();
const geometry = props.lesson.scene === 'slice';
const plan = plans[props.lesson.scene];
const course = topics[props.lesson.scene];
const bench = ref<InstanceType<typeof CourseDesk>>();
function resetCourse() {
  reveal.value = false;
  pen.value = false;
  chalk.value?.reset();
  viewer.value?.reset();
  bench.value?.reset();
}
const inquiry = ref(initialInquiry(props.lesson.scene));
const activity = activities[props.lesson.scene];
const science = ['化学', '数学', '物理', '生物'].includes(props.lesson.subject);
const runningModel = ref(false);
const inspecting = ref(false);
const viewer = ref<InstanceType<typeof Viewer>>();
function switchView() {
  pen.value = false;
  chalk.value?.reset();
  inspecting.value = !inspecting.value;
}
function fallback() {
  inspecting.value = false;
  hint('此电脑未启用 WebGL 2，已返回同屏操作。');
}
const quiz = ref(false);
type Board = 'exercise' | 'instrument' | 'investigation';
const classroomPanel = ref<Board | undefined>(
  props.startInvestigation && props.lesson.stage === '高中'
    ? 'investigation'
    : undefined,
);
const investigating = computed(() => classroomPanel.value === 'investigation');
const practicing = computed(
  () => investigating.value || classroomPanel.value === 'exercise',
);
const instrumentOpen = computed(() => classroomPanel.value === 'instrument');
const reviewing = ref(false);
const reviewCount = ref(0);
const pictures = ref<InstanceType<typeof PictureReview>>();
function toggleReview() {
  reviewing.value = !reviewing.value;
  if (reviewing.value) {
    pauseDemo();
    runningModel.value = false;
    stopCut();
  }
}
async function putPictures(files: File[], names?: string[]) {
  if (!reviewing.value) {
    toggleReview();
    await nextTick();
  }
  await pictures.value?.receive(files, names);
}
function refreshCameras() {
  viewer.value?.snapshot();
  comparison.value?.snapshot();
  bench.value?.snapshot();
}
const {
  busy: capturing,
  preview: crop,
  feedback: captureTip,
  take,
  confirm: confirmCrop,
  cancel: cancelCrop,
} = useBenchCapture(
  refreshCameras,
  (file, name) => void putPictures([file], [name]),
);
// 只接收本节课的粘贴，保留输入框和其他编辑器自己的粘贴行为。
useEventListener('paste', async (event: ClipboardEvent) => {
  const target = event.target;
  const page = root.value;
  if (
    !page?.isConnected ||
    event.defaultPrevented ||
    isEditingText(target) ||
    capturing.value ||
    page.querySelector('dialog[open]')
  ) {
    return;
  }
  if (
    target !== document.body &&
    target !== document.documentElement &&
    (!(target instanceof Node) || !page.contains(target))
  ) {
    return;
  }
  const files = getClipboardImageFiles(event);
  if (!files.length) {
    return;
  }
  event.preventDefault();
  await putPictures(files);
});
function instrumentFor(scene: string) {
  switch (scene) {
    case 'boyle':
    case 'charles':
    case 'idealvolume':
      return { label: '气体实操', component: GasBench };
    case 'capacitor':
      return { label: '充放电实操', component: CapacitorBench };
    case 'capillary':
      return { label: '毛细管实操', component: CapillaryBench };
    case 'chemicalbalance':
    case 'equilibriumconstant':
      return { label: '平衡实操', component: EquilibriumBench };
    case 'crystal':
      return { label: '晶胞实操', component: LatticeBench };
    case 'dissociation':
      return { label: '稀释实操', component: DilutionBench };
    case 'electrolyte':
      return { label: '导电实操', component: ConductivityBench };
    case 'electron':
      return { label: '电子束实操', component: BeamBench };
    case 'equipotential':
      return { label: '电势实操', component: PotentialBench };
    case 'faraday':
      return { label: '感应实操', component: InductionBench };
    case 'film':
      return { label: '油膜实操', component: FilmBench };
    case 'flame':
      return { label: '焰色实操', component: FlameBench };
    case 'interference':
    case 'slit':
      return { label: '光屏测量', component: FringeBench };
    case 'isomers':
      return { label: '碳链拼搭', component: IsomersBench };
    case 'magpath':
      return { label: '磁轨实操', component: OrbitBench };
    case 'organic':
      return { label: '碳键实操', component: CarbonBench };
    case 'photoelectric':
      return { label: '光电实操', component: PhotoelectricBench };
    case 'polarity':
      return { label: '极性实操', component: DipoleBench };
    case 'polarization':
      return { label: '偏振实操', component: PolarizationBench };
    case 'precipitate':
      return { label: '沉淀实操', component: PrecipitationBench };
    case 'ruler':
      return { label: '实物读尺', component: RulerBench };
    case 'transformer':
      return { label: '变压器实操', component: TransformerBench };
    case 'tyndall':
      return { label: '散射实操', component: TyndallBench };
  }
}
const deskInstrument = instrumentFor(props.lesson.scene);
const quizAnswer = ref(-1);
const columns =
  plan?.columns ??
  (geometry
    ? ['切法与偏移', '棱长', '截面', '面积']
    : ['左侧', '右侧', '现象', '水平时力矩']);
const root = ref<HTMLElement>();
const chalk = ref<InstanceType<typeof Chalk>>();
const meter = ref<InstanceType<typeof ApparatusView>>();
const rig = ref(initialBench());
const sides: Side[] = ['left', 'right'];
const settled = ref(false);
const guides = ref(false);
const held = ref(false);
const showTable = ref(false);
const showGraph = ref(false);
const hideModels = ref(false);
watch(showGraph, () => {
  hideModels.value = false;
});
const pen = ref(false);
const reveal = ref(false);
const comparing = ref(false);
const posted = ref('');
const chosen = ref(-1);
const deleting = ref(false);
const message = ref('');
const model = ref<Experiment>({
  geometry,
  position: 0,
  direction: 'diagonal',
  length: 2,
  slope: 42,
  open: false,
  split: false,
  sphere: false,
  labels: true,
  arrows: false,
  left: { count: 2, distance: 2 },
  right: { count: 1, distance: 3 },
  yaw: 0.32,
  pitch: 0.41,
  zoom: 1,
});
const startModel = { ...model.value };
const section = computed(() => measuredSection(model.value));
const measure = computed(() => readings(rig.value));
const empty = computed(() => !rig.value.left.count && !rig.value.right.count);
const ready = computed(() => rig.value.mounted && !rig.value.trim);
const normal = computed(() => ready.value && (settled.value || !empty.value));
const questions =
  plan?.prompts ??
  (geometry
    ? [
        '从一个角切进去，截面什么时候会从三角形变成六边形？',
        '保持刀口水平，上下平移，截面积会变化吗？',
        '怎样切出一个五边形？请说出平面经过了哪些面。',
        '切面经过正方体中心，就一定是正六边形吗？',
      ]
    : [
        '只移动右边的钩码，挂在几厘米处能让杠杆水平平衡？',
        '左侧钩码数量增加一倍，怎样移动右侧钩码才能重新平衡？',
        '两边钩码数量不同，杠杆也能水平平衡吗？请用实验说明。',
        '让两边的力和力臂都改变，试着找出另一组平衡数据。',
      ]);
const {
  active,
  cards,
  clear: clearResponses,
  count: groups,
  drafts,
  filled,
  group,
  history,
  prediction,
  question,
  select,
  thought,
  topic,
  volatile,
} = useResponses(props.lesson.scene, questions);
const flaskDesk = useFlask(props.lesson.scene, question);
const ec = useCell(props.lesson.scene, question);
const { state: cell, start: ecStart, phase: ecPhase, playing: ecRunning } = ec;
const ecBench = ref<InstanceType<typeof CellBench>>();
const ecFeedback = ref<InstanceType<typeof CellFeedback>>();
function switchCell(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    ec.restore();
  } else {
    ec.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepCell() {
  ec.remember();
  hint(
    ecStart.value
      ? '下一组沿用本组装置与过程，清空学生作答。'
      : '已恢复任务默认起点。',
  );
}
const duo = useImpact(props.lesson.scene, question);
const {
  state: impact,
  start: duoStart,
  phase: duoPhase,
  playing: duoRunning,
} = duo;
const duoBench = ref<InstanceType<typeof ImpactBench>>();
const duoFeedback = ref<InstanceType<typeof ImpactFeedback>>();
function switchImpact(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    duo.restore();
  } else {
    duo.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepImpact() {
  duo.remember();
  hint(
    duoStart.value
      ? '下一组沿用装置、标定与观察进度，清空学生作答。'
      : '已恢复任务默认起点。',
  );
}
const soundDesk = useAcoustics(props.lesson.scene, question);
const {
  state: acoustics,
  start: soundDeskStart,
  phase: soundDeskPhase,
  playing: soundDeskRunning,
} = soundDesk;
const soundDeskBench = ref<InstanceType<typeof AcousticsBench>>();
const soundDeskFeedback = ref<InstanceType<typeof AcousticsFeedback>>();
function switchAcoustics(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    soundDesk.restore();
  } else {
    soundDesk.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepAcoustics() {
  soundDesk.remember();
  hint(
    soundDeskStart.value
      ? '下一组沿用实验条件和观察进度，清空学生作答。'
      : '已恢复任务默认起点。',
  );
}
const heatDesk = useCalorimeter(props.lesson.scene, question);
const {
  state: calorimeter,
  start: heatDeskStart,
  phase: heatDeskPhase,
  playing: heatDeskRunning,
} = heatDesk;
const heatDeskBench = ref<InstanceType<typeof CalorimeterBench>>();
const heatDeskFeedback = ref<InstanceType<typeof CalorimeterFeedback>>();
function switchCalorimeter(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    heatDesk.restore();
  } else {
    heatDesk.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepCalorimeter() {
  heatDesk.remember();
  hint(
    heatDeskStart.value
      ? '下一组沿用实验条件和观察进度，清空学生作答。'
      : '已恢复任务默认起点。',
  );
}
const dropDesk = useDrop(props.lesson.scene, question);
const {
  state: drop,
  start: dropDeskStart,
  phase: dropDeskPhase,
  playing: dropDeskRunning,
} = dropDesk;
const dropDeskBench = ref<InstanceType<typeof DropBench>>();
const dropDeskFeedback = ref<InstanceType<typeof DropFeedback>>();
function switchDrop(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    dropDesk.restore();
  } else {
    dropDesk.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepDrop() {
  dropDesk.remember();
  hint(
    dropDeskStart.value
      ? '下一组沿用实验条件和观察进度，清空学生作答。'
      : '已恢复任务默认起点。',
  );
}
const rateDesk = useKinetics(props.lesson.scene, question);
const {
  state: kinetics,
  start: rateDeskStart,
  phase: rateDeskPhase,
  playing: rateDeskRunning,
} = rateDesk;
const rateDeskBench = ref<InstanceType<typeof KineticsBench>>();
const rateDeskFeedback = ref<InstanceType<typeof KineticsFeedback>>();
function switchKinetics(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    rateDesk.restore();
  } else {
    rateDesk.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepKinetics() {
  rateDesk.remember();
  hint(
    rateDeskStart.value
      ? '下一组沿用实验条件和观察进度，清空学生作答。'
      : '已恢复任务默认起点。',
  );
}
const ticker = useTicker(props.lesson.scene, question);
const {
  state: tape,
  start: tickerStart,
  phase: tickerPhase,
  playing: tickerRunning,
} = ticker;
const tickerBench = ref<InstanceType<typeof TapeBench>>();
const tickerFeedback = ref<InstanceType<typeof TapeFeedback>>();
function switchTape(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    ticker.restore();
  } else {
    ticker.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepTape() {
  ticker.remember();
  hint(
    tickerStart.value
      ? '下一组沿用小车、纸带与取点，清空学生作答。'
      : '已恢复任务默认起点。',
  );
}
const rust = useCorrosion(props.lesson.scene, question);
const {
  state: corrosion,
  start: rustStart,
  phase: rustPhase,
  playing: rustRunning,
} = rust;
const rustBench = ref<InstanceType<typeof RustBench>>();
const rustFeedback = ref<InstanceType<typeof RustFeedback>>();
function switchRust(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    rust.restore();
  } else {
    rust.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepRust() {
  rust.remember();
  hint(
    rustStart.value
      ? '下一组沿用当前条件和已发生的变化，清空学生作答。'
      : '已恢复任务默认起点。',
  );
}
const rays = useRay(props.lesson.scene, question, reveal);
const { state: ray, start: rayStart } = rays;
const rayBench = ref<InstanceType<typeof RayBench>>();
const rayFeedback = ref<InstanceType<typeof RayFeedback>>();
function switchRay(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    rays.restore();
  } else {
    rays.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepRay() {
  rays.remember();
  hint(
    rayStart.value
      ? '下一组沿用光路、游标和遮挡状态，清空测点。'
      : '已恢复任务默认起点。',
  );
}
const colors = useColorimetry(props.lesson.scene, question);
const { state: colorTest, start: colorStart, flight } = colors;
const colorBench = ref<InstanceType<typeof ColorBench>>();
const colorFeedback = ref<InstanceType<typeof ColorFeedback>>();
function switchColor(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    colors.restore();
  } else {
    colors.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepColor() {
  colors.remember();
  hint(
    colorStart.value
      ? '下一组沿用杯序、滴管和纸面状态，清空作答。'
      : '已恢复任务默认起点。',
  );
}
const springDesk = useSpring(props.lesson.scene, question);
const {
  state: spring,
  start: springStart,
  position: stretch,
  moving: vibrating,
} = springDesk;
const springBench = ref<InstanceType<typeof SpringBench>>();
const springFeedback = ref<InstanceType<typeof SpringFeedback>>();
function switchSpring(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    springDesk.restore();
  } else {
    springDesk.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepSpring() {
  springDesk.remember();
  hint(
    springStart.value
      ? '下一组沿用器材、挂码和零点，清空测点。'
      : '已恢复任务默认起点。',
  );
}
const titration = useBurette(props.lesson.scene, question);
const {
  state: burette,
  start: buretteStart,
  running: flowing,
  choices: buretteChoices,
} = titration;
const buretteBench = ref<InstanceType<typeof BuretteBench>>();
const buretteFeedback = ref<InstanceType<typeof BuretteFeedback>>();
const dispensing = computed(
  () =>
    flowing.value || !!buretteBench.value?.moving || !!viewer.value?.dispensing,
);
function switchBurette(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    titration.restore();
  } else {
    titration.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepBurette() {
  titration.remember();
  hint(
    buretteStart.value
      ? '下一组沿用此刻读数、管尖和混匀状态，清空作答。'
      : '已恢复任务默认起点。',
  );
}
watch(inspecting, () => titration.pause());
const probeDesk = useThermometer(props.lesson.scene, question);
const { probe, start: probeStart, running: probeRunning } = probeDesk;
const probeFeedback = ref<InstanceType<typeof ProbeFeedback>>();
function switchProbe(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    probeDesk.restore();
  } else {
    probeDesk.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepProbe() {
  probeDesk.remember();
  hint(
    probeStart.value
      ? '下一组沿用此刻的液温、温度计位置和曲线，清空作答。'
      : '恢复测温任务的默认起点。',
  );
}
const { flask, start: flaskStart, round: flaskRound } = flaskDesk;
const scaleDesk = useWeigh(props.lesson.scene, question);
const { scale, start: scaleStart, choices: scaleChoices } = scaleDesk;
const scaleBench = ref<InstanceType<typeof ScaleBench>>();
const scaleFeedback = ref<InstanceType<typeof ScaleFeedback>>();
const cylinder = computed(() => scale.value?.cylinder);
const cylinderBench = ref<InstanceType<typeof CylinderBench>>();
const cylinderFeedback = ref<InstanceType<typeof CylinderFeedback>>();
function transferScale() {
  scaleDesk.transfer();
  inspecting.value = false;
  reveal.value = false;
  pen.value = false;
  chalk.value?.reset();
  posted.value = '';
}
watch(scale, (s) => {
  if (s?.blind) {
    inspecting.value = false;
  }
});
function switchScale(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    scaleDesk.restore();
  } else {
    flaskDesk.restore();
    scaleDesk.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepScale() {
  scaleDesk.remember();
  if (cylinder.value) {
    hint(
      scaleStart.value
        ? '下一组沿用量筒状态和初读，清空数值作答。'
        : '已取消量筒起点。',
    );
    return;
  }
  hint(
    scaleStart.value
      ? '下一组将从当前天平状态开始，保留砝码、游码和零点。'
      : '已恢复任务的默认起点。',
  );
}
const flaskFeedback = ref<InstanceType<typeof FlaskFeedback>>();
const observingFlask = ref(false);
watch([flaskRound, inspecting], () => {
  observingFlask.value = false;
});
function switchSight() {
  observingFlask.value = !observingFlask.value;
  reveal.value = false;
  pen.value = false;
  chalk.value?.reset();
}
function switchFlask(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    flaskDesk.restore();
  } else {
    flaskDesk.choose(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepFlask() {
  flaskDesk.remember();
  hint(
    flaskStart.value
      ? '下一组将沿用当前液面、视线与转移状态。'
      : '已恢复任务的默认起点。',
  );
}
const {
  initial: tankTask,
  tank,
  start: tankStart,
  restoreTank,
  setTankTask,
  resetTank,
  rememberTank,
  editTank,
  checkTank,
} = useOverflow(props.lesson.scene, question);
const tankFeedback = ref<InstanceType<typeof OverflowFeedback>>();
const tankReading = computed(() =>
  tank.value ? readTank(tank.value) : undefined,
);
function switchTank(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    restoreTank();
  } else {
    setTankTask(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepTank() {
  rememberTank();
  hint(
    tankStart.value
      ? '下一组将沿用当前液位、方柱位置和接液状态。'
      : '已恢复任务的默认起点。',
  );
}
const {
  hasRail,
  rail,
  optics,
  preset: railStart,
  setExercise,
  restoreRail,
  resetRail,
  replaceLens,
  setRailStart,
  editRail,
  measureRail,
} = useRail(props.lesson.scene, question);
function switchRail(task?: number) {
  const answer = inquiry.value.answer;
  if (task === undefined) {
    restoreRail();
  } else {
    setExercise(task);
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepRail() {
  setRailStart();
  hint(
    railStart.value
      ? '已保留器材位置、焦距和遮挡状态，下一组从这里开始。'
      : '下一组将从任务默认位置开始。',
  );
}
const {
  hasSalt,
  batch,
  tray,
  restoreBatch,
  openSalt,
  resetBatch,
  sameStart,
  setStart,
  act,
  moveStep,
  mark,
} = useSalt(props.lesson.scene, question);
const showMass = ref(false);
watch(
  batch,
  (b) => {
    if (!b?.cursor) {
      showMass.value = false;
    }
    posted.value = '';
    reveal.value = b?.answer !== undefined;
    if (!comparing.value) {
      chosen.value = -1;
    }
  },
  { flush: 'sync' },
);
function toggleSalt() {
  const answer = inquiry.value.answer;
  if (batch.value) {
    restoreBatch();
  } else {
    openSalt();
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepSample() {
  setStart();
  hint(
    sameStart.value
      ? '下一组将从当前步骤开始，作答单独填写。'
      : '已取消全班起点，下一组从称取粗盐开始。',
  );
}
const {
  initial: wireGoal,
  board,
  reading: electrical,
  cutting: removing,
  masked,
  showCurrent,
  highlight,
  history: wireHistory,
  setGoal,
  resetBoard,
  replayBoard,
  leaveBoard,
  edit: wireEdit,
  slide,
  undo,
  remember,
} = useWiring(props.lesson.scene, question);
const estimate = ref<Estimate>();
const meterList = computed(() =>
  estimate.value && electrical.value
    ? dials(electrical.value, estimate.value)
    : [],
);
const validMeters = computed(() =>
  meterList.value.filter((d) => !d.unavailable),
);
const canRead = computed(
  () =>
    validMeters.value.length > 0 && validMeters.value.every((d) => d.filled),
);
function toggleDials() {
  pen.value = false;
  chalk.value?.reset();
  estimate.value = estimate.value ? undefined : freshEstimate();
}
function recordReading(unit: 'A' | 'V', event: Event) {
  if (estimate.value) {
    estimate.value = {
      ...estimate.value,
      [unit]: (event.target as HTMLInputElement).value,
      checked: false,
    };
  }
}
function gradeReading() {
  if (estimate.value && canRead.value) {
    estimate.value = { ...estimate.value, checked: true };
  }
}
watch(
  estimate,
  () => {
    posted.value = '';
    if (!comparing.value) {
      chosen.value = -1;
    }
  },
  { flush: 'sync' },
);
function openBoard(goal?: Goal) {
  const answer = inquiry.value.answer;
  if (goal) {
    setGoal(goal);
  } else {
    leaveBoard();
  }
  inspecting.value = false;
  nextTrial();
  inquiry.value.answer = answer;
}
function keepBoard() {
  remember();
  hint('已设为本班起点，换组时恢复这套接线。');
}
watch(
  board,
  () => {
    estimate.value = undefined;
    reveal.value = false;
    posted.value = '';
    if (!comparing.value) {
      chosen.value = -1;
    }
  },
  { flush: 'sync' },
);
const comparison = ref<InstanceType<typeof MistakeComparison>>();
const customDesk = computed(
  () =>
    !!(
      cell.value ||
      impact.value ||
      acoustics.value ||
      calorimeter.value ||
      drop.value ||
      kinetics.value ||
      tape.value ||
      corrosion.value ||
      ray.value ||
      colorTest.value ||
      spring.value ||
      burette.value ||
      probe.value ||
      scale.value ||
      flask.value ||
      tank.value ||
      rail.value ||
      batch.value ||
      board.value
    ),
);
const {
  tasks,
  task,
  attempt,
  verdict,
  adjust,
  check,
  options,
  example,
  index: demoIndex,
  progress,
  playing,
  fixed,
  complete,
  demonstration,
  pauseDemo,
  switchDemo,
  restoreDemo,
  rewind,
  playDemo,
  seek,
  redo,
} = useMistakes(props.lesson.scene, question, () => {
  const answer = inquiry.value.answer;
  nextTrial();
  inquiry.value.answer = answer;
  inspecting.value = false;
  held.value = false;
  message.value = '';
});
const lock = ref<FixedAxis>();
const source = ref<Source>('forecast');
const submission = ref<Submission>();
const turn = ref(0);
const plotPanel = computed(() =>
  lock.value
    ? { lock: lock.value, source: source.value, entry: submission.value }
    : undefined,
);
function newPoint() {
  turn.value++;
  submission.value = undefined;
  posted.value = '';
  if (lock.value) {
    reveal.value = false;
  }
}
function switchPlot(key?: FixedAxis) {
  runningModel.value = false;
  inspecting.value = false;
  pen.value = false;
  chalk.value?.reset();
  reveal.value = false;
  lock.value = key;
  newPoint();
}
watch(
  [
    () => inquiry.value.value,
    () => inquiry.value.second,
    active,
    question,
    source,
  ],
  () => {
    if (lock.value) {
      newPoint();
    }
  },
  { flush: 'sync' },
);
watch(
  [customDesk, example],
  () => {
    if (lock.value && (customDesk.value || example.value)) {
      lock.value = undefined;
      newPoint();
    }
  },
  { flush: 'sync' },
);
watch(
  [progress, fixed, demoIndex, attempt],
  () => {
    reveal.value = fixed.value;
    posted.value = '';
    if (!comparing.value) {
      chosen.value = -1;
    }
  },
  { flush: 'sync' },
);
const wall = ref(false);
watch([wall, comparing, pen, quiz, practicing, showTable, reviewing], () => {
  springDesk.settle();
  probeDesk.pause();
  titration.pause();
});
const covered = ref(false);
const thoughtInput = ref<HTMLTextAreaElement>();
const predictionInput = ref<HTMLInputElement>();
let pool: number[] = [];
function draw() {
  if (!pool.length || (pool.length === 1 && pool[0] === active.value)) {
    pool = cards.value.map((c) => c.slot);
  }
  const options = pool.filter((i) => i !== active.value);
  const sample = options.length ? options : pool;
  const index = sample[Math.floor(Math.random() * sample.length)] ?? 0;
  pool = pool.filter((i) => i !== index);
  choose(index);
}
function choose(index: number) {
  if (index !== active.value || comparing.value) {
    select(index);
    nextTrial();
  }
  void nextTick(() => predictionInput.value?.focus());
}
function togglePractice(next: Board) {
  pauseDemo();
  runningModel.value = false;
  stopCut();
  classroomPanel.value = classroomPanel.value === next ? undefined : next;
}
function toggleWall() {
  pauseDemo();
  wall.value = !wall.value;
  covered.value = false;
  pen.value = false;
  quiz.value = false;
  runningModel.value = false;
  stopCut();
  predictionInput.value?.focus();
}
function advance(e: KeyboardEvent) {
  if (!e.isComposing && !e.repeat && prediction.value.trim()) {
    e.preventDefault();
    if (wall.value) {
      nextGroup();
    } else {
      thoughtInput.value?.focus();
    }
  }
}
function nextTrial(freshSample = false) {
  rewind();
  if (lock.value) {
    newPoint();
  }
  colors.reset();
  ec.pause();
  ec.reset();
  duo.pause();
  duo.reset();
  soundDesk.pause();
  soundDesk.reset();
  heatDesk.pause();
  heatDesk.reset();
  dropDesk.pause();
  dropDesk.reset();
  rateDesk.pause();
  rateDesk.reset();
  ticker.pause();
  ticker.reset();
  rust.pause();
  rust.reset();
  rays.reset();
  springDesk.reset();
  titration.reset();
  probeDesk.reset();
  scaleDesk.reset();
  flaskDesk.reset();
  resetTank();
  resetRail();
  showMass.value = false;
  resetBatch(freshSample);
  estimate.value = undefined;
  if (board.value) {
    resetBoard();
  }
  runningModel.value = false;
  quiz.value = false;
  if (
    !customDesk.value &&
    !example.value &&
    plan &&
    choicesFor(inquiry.value).length
  ) {
    inquiry.value.answer = -1;
  }
  stopCut();
  reveal.value = false;
  posted.value = '';
  chosen.value = -1;
  comparing.value = false;
  pen.value = false;
  chalk.value?.reset();
  resetTime();
}
function nextGroup() {
  choose((active.value + 1) % groups.value);
}
function leaveSpecialDesk() {
  ec.pause();
  ec.restore();
  duo.pause();
  duo.restore();
  soundDesk.pause();
  soundDesk.restore();
  heatDesk.pause();
  heatDesk.restore();
  dropDesk.pause();
  dropDesk.restore();
  rateDesk.pause();
  rateDesk.restore();
  ticker.pause();
  ticker.restore();
  rust.pause();
  rust.restore();
  rays.restore();
  colors.restore();
  springDesk.restore();
  titration.restore();
  probeDesk.restore();
  scaleDesk.restore();
  flaskDesk.restore();
  restoreTank();
  restoreRail();
  restoreBatch();
  leaveBoard();
}
function revisit(text: string) {
  const ecTask = ecTasks.findIndex(([, prompt]) => text === prompt);
  const duoTask = duoTasks.findIndex(([, prompt]) => text === prompt);
  const soundDeskTask = soundDeskTasks.findIndex(
    ([, prompt]) => text === prompt,
  );
  const heatDeskTask = heatDeskTasks.findIndex(([, prompt]) => text === prompt);
  const dropDeskTask = dropDeskTasks.findIndex(([, prompt]) => text === prompt);
  const rateDeskTask = rateDeskTasks.findIndex(([, prompt]) => text === prompt);
  const tickerTask = tickerTasks.findIndex(([, prompt]) => text === prompt);
  const rustTask = rustTasks.findIndex(([, prompt]) => text === prompt);
  const rayTask = rayTasks.findIndex(([, prompt]) => text === prompt);
  const colorTask = colorTasks.findIndex(([, prompt]) => text === prompt);
  const hanging = springTasks.findIndex(([, prompt]) => text === prompt);
  const titrating = buretteChoices.find((i) => buretteTasks[i][1] === text);
  const measuring = probeTasks.findIndex(([, prompt]) => prompt === text);
  const weighing = liquidQuestions.includes(text)
    ? 6
    : scaleTasks.findIndex(([, prompt]) => prompt === text);
  const dilution = flaskTasks.findIndex(([, prompt]) => prompt === text);
  const fluid = tankTasks.findIndex(([, prompt]) => prompt === text);
  const optical = opticalTasks.findIndex(([, prompt]) => prompt === text);
  const goal = (Object.keys(goals) as Goal[]).find(
    (key) => goals[key][1] === text,
  );
  const exercise = tasks.findIndex(
    (t, i) => text === '排错 ' + (i + 1) + ' · ' + t.prompt,
  );
  const i = options.findIndex(
    (e) => text === '如果' + e.title + '，会出现什么现象？怎样验证？',
  );
  if (ec.first !== undefined && ecTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    ec.choose(ecTask);
  } else if (duo.first !== undefined && duoTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    duo.choose(duoTask);
  } else if (soundDesk.first !== undefined && soundDeskTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    soundDesk.choose(soundDeskTask);
  } else if (heatDesk.first !== undefined && heatDeskTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    heatDesk.choose(heatDeskTask);
  } else if (dropDesk.first !== undefined && dropDeskTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    dropDesk.choose(dropDeskTask);
  } else if (rateDesk.first !== undefined && rateDeskTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    rateDesk.choose(rateDeskTask);
  } else if (ticker.first !== undefined && tickerTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    ticker.choose(tickerTask);
  } else if (rust.first !== undefined && rustTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    rust.choose(rustTask);
  } else if (rays.first !== undefined && rayTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    rays.choose(rayTask);
  } else if (colors.first !== undefined && colorTask >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    colors.choose(colorTask);
  } else if (springDesk.first !== undefined && hanging >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    springDesk.choose(hanging);
  } else if (titrating !== undefined) {
    if (example.value) {
      switchDemo(-1);
    }
    titration.choose(titrating);
  } else if (probeDesk.first !== undefined && measuring >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    flaskDesk.restore();
    scaleDesk.restore();
    probeDesk.choose(measuring);
  } else if (scaleChoices.includes(weighing)) {
    probeDesk.restore();
    if (example.value) {
      switchDemo(-1);
    }
    flaskDesk.restore();
    scaleDesk.choose(weighing);
  } else if (flaskDesk.enabled && dilution >= flaskDesk.first) {
    probeDesk.restore();
    if (example.value) {
      switchDemo(-1);
    }
    scaleDesk.restore();
    flaskDesk.choose(dilution);
  } else if (tankTask >= 0 && fluid >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    setTankTask(fluid);
  } else if (hasRail && optical >= 0) {
    if (example.value) {
      switchDemo(-1);
    }
    setExercise(optical);
  } else if (hasSalt && saltPrompts.includes(text)) {
    if (example.value) {
      switchDemo(-1);
    }
    if (!batch.value) {
      openSalt();
    }
  } else if (goal && wireGoal) {
    if (example.value) {
      switchDemo(-1);
    }
    if (board.value?.goal !== goal) {
      setGoal(goal);
    }
  } else if (exercise >= 0) {
    leaveSpecialDesk();
    switchDemo(exercise, true);
  } else if (i >= 0 && (i !== demoIndex.value || attempt.value)) {
    leaveSpecialDesk();
    switchDemo(i);
  } else if (questions.includes(text)) {
    leaveSpecialDesk();
    if (example.value) {
      switchDemo(-1);
    }
  }
  question.value = text;
  nextTrial();
}
function nextQuestion() {
  if (cell.value) {
    switchCell((cell.value.task + 1) % ecTasks.length);
    return;
  }
  if (impact.value) {
    switchImpact((impact.value.task + 1) % duoTasks.length);
    return;
  }
  if (acoustics.value) {
    switchAcoustics((acoustics.value.task + 1) % soundDeskTasks.length);
    return;
  }
  if (calorimeter.value) {
    switchCalorimeter((calorimeter.value.task + 1) % heatDeskTasks.length);
    return;
  }
  if (drop.value) {
    switchDrop((drop.value.task + 1) % dropDeskTasks.length);
    return;
  }
  if (kinetics.value) {
    switchKinetics((kinetics.value.task + 1) % rateDeskTasks.length);
    return;
  }
  if (tape.value) {
    switchTape((tape.value.task + 1) % tickerTasks.length);
    return;
  }
  if (corrosion.value) {
    switchRust((corrosion.value.task + 1) % rustTasks.length);
    return;
  }
  if (ray.value) {
    switchRay((ray.value.task + 1) % rayTasks.length);
    return;
  }
  if (colorTest.value) {
    switchColor((colorTest.value.task + 1) % colorTasks.length);
    return;
  }
  if (spring.value) {
    switchSpring((spring.value.task + 1) % springTasks.length);
    return;
  }
  if (burette.value) {
    const index = buretteChoices.indexOf(burette.value.task);
    switchBurette(buretteChoices[(index + 1) % buretteChoices.length]);
    return;
  }
  if (probe.value) {
    switchProbe((probe.value.task + 1) % probeTasks.length);
    return;
  }
  if (scaleChoices.length === 1 && cylinder.value?.mode === 'liquid') {
    const i = liquidQuestions.indexOf(question.value);
    question.value =
      liquidQuestions[(i + 1) % liquidQuestions.length] ?? scaleTasks[6][1];
    nextTrial();
    return;
  }
  if (scale.value) {
    const index = scaleChoices.indexOf(scale.value.task);
    switchScale(scaleChoices[(index + 1) % scaleChoices.length]);
    return;
  }
  if (flask.value) {
    const next = flask.value.task + 1;
    switchFlask(next < flaskTasks.length ? next : flaskDesk.first);
    return;
  }
  if (tank.value) {
    switchTank((tank.value.task + 1) % tankTasks.length);
    return;
  }
  if (rail.value) {
    switchRail((rail.value.task + 1) % opticalTasks.length);
    return;
  }
  if (batch.value) {
    revisit(
      saltPrompts[
        (saltPrompts.indexOf(topic.value) + 1) % saltPrompts.length
      ] ?? '',
    );
    return;
  }
  if (board.value) {
    const keys = Object.keys(goals) as Goal[];
    openBoard(keys[(keys.indexOf(board.value.goal) + 1) % keys.length]);
    return;
  }
  if (attempt.value && task.value) {
    if (tasks.length > 1) {
      switchDemo((demoIndex.value + 1) % tasks.length, true);
    } else {
      const original = '排错 1 · ' + task.value.prompt;
      revisit(
        question.value === original
          ? '怎样用两次不同的操作验证你的判断？'
          : original,
      );
    }
    return;
  }
  if (example.value) {
    if (options.length > 1) {
      switchDemo((demoIndex.value + 1) % options.length);
    } else {
      revisit('怎样改正「' + example.value.title + '」？你会如何检查结果？');
    }
    return;
  }
  const index = questions.indexOf(topic.value);
  revisit(questions[(index + 1) % questions.length] ?? '');
}
const seconds = ref(60);
const remaining = ref(60);
const running = ref(false);
const clock = computed(
  () =>
    Math.trunc(remaining.value / 60) +
    ':' +
    String(remaining.value % 60).padStart(2, '0'),
);
let timer = 0;
function pause() {
  clearInterval(timer);
  running.value = false;
}
function resetTime() {
  pause();
  remaining.value = seconds.value;
}
function toggleTimer() {
  if (running.value) {
    pause();
    return;
  }
  if (!remaining.value) {
    resetTime();
  }
  const until = Date.now() + remaining.value * 1000;
  running.value = true;
  timer = window.setInterval(() => {
    remaining.value = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    if (!remaining.value) {
      pause();
    }
  }, 200);
}
onDeactivated(() => {
  ec.pause();
  duo.pause();
  soundDesk.pause();
  heatDesk.pause();
  dropDesk.pause();
  rateDesk.pause();
  ticker.pause();
  rust.pause();
  springDesk.settle();
  titration.pause();
  probeDesk.pause();
  stopCut();
  runningModel.value = false;
});
onBeforeUnmount(() => {
  stopCut();
  pause();
  clearTimeout(timeout);
});
const { images, trials, summary, warning } = useLessonLog(props.lesson.scene);
const collection = computed(() => tankSummary(trials.value));
const preparation = computed(() => flaskSummary(trials.value));
const temperatures = computed(() => probeSummary(trials.value));
const titrations = computed(() => buretteSummary(trials.value));
const springStats = computed(() => springSummary(trials.value));
const colorStats = computed(() => colorSummary(trials.value));
const ecStats = computed(() => cellSummary(trials.value));
const duoStats = computed(() => impactSummary(trials.value));
const soundDeskStats = computed(() => acousticsSummary(trials.value));
const heatDeskStats = computed(() => calorimeterSummary(trials.value));
const dropDeskStats = computed(() => dropSummary(trials.value));
const rateDeskStats = computed(() => kineticsSummary(trials.value));
const tickerStats = computed(() => tapeSummary(trials.value));
const rustStats = computed(() => corrosionSummary(trials.value));
const rayStats = computed(() => raySummary(trials.value));
const weighingSummary = computed(() => scaleSummary(trials.value));
const plotSeries = computed(() => seriesFor(trials.value));
function toggleGraph() {
  showGraph.value = !showGraph.value;
  showTable.value = showGraph.value;
}
const tableColumns = computed(() => {
  if (course && trials.value.length && trials.value.every((t) => t.plot)) {
    return plotColumns(course);
  }
  if (
    !trials.value.some(
      (t) =>
        t.demo ||
        t.wiring ||
        t.batch ||
        t.rail ||
        t.tank ||
        t.flask ||
        t.probe ||
        t.burette ||
        t.spring ||
        t.colorTest ||
        t.cell ||
        t.impact ||
        t.acoustics ||
        t.calorimeter ||
        t.drop ||
        t.kinetics ||
        t.tape ||
        t.corrosion ||
        t.ray ||
        t.scale ||
        t.plot,
    )
  ) {
    return columns;
  }
  if (trials.value.every((t) => t.cell)) {
    return cellColumns;
  }
  if (trials.value.every((t) => t.impact)) {
    return impactColumns;
  }
  if (trials.value.every((t) => t.acoustics)) {
    return acousticsColumns;
  }
  if (trials.value.every((t) => t.calorimeter)) {
    return calorimeterColumns;
  }
  if (trials.value.every((t) => t.drop)) {
    return dropColumns;
  }
  if (trials.value.every((t) => t.kinetics)) {
    return kineticsColumns;
  }
  if (trials.value.every((t) => t.tape)) {
    return tapeColumns;
  }
  if (trials.value.every((t) => t.corrosion)) {
    return corrosionColumns;
  }
  if (trials.value.every((t) => t.ray)) {
    return rayColumns;
  }
  if (trials.value.every((t) => t.colorTest)) {
    return colorColumns;
  }
  if (trials.value.every((t) => t.spring)) {
    return springColumns;
  }
  if (trials.value.every((t) => t.burette)) {
    return buretteColumns;
  }
  if (trials.value.every((t) => t.probe)) {
    return probeColumns;
  }
  if (trials.value.every((t) => t.scale)) {
    return measurementColumns(trials.value);
  }
  if (trials.value.every((t) => t.flask)) {
    return trials.value[0]?.flask?.basic ? basicColumns : flaskColumns;
  }
  if (trials.value.every((t) => t.tank)) {
    return tankColumns;
  }
  if (trials.value.every((t) => t.rail)) {
    return railColumns;
  }
  if (trials.value.every((t) => t.batch)) {
    return saltColumns;
  }
  if (trials.value.every((t) => t.wiring)) {
    return circuitColumns;
  }
  if (trials.value.every((t) => t.demo)) {
    return mistakeColumns;
  }
  return ['条件 / 情境', '参数 / 对照', '结果 / 现象', '补充 / 改正'];
});
const desk = ref<HTMLElement>();
const saving = ref(false);
const paired = ref(false);
const benchActive = computed(
  () =>
    ![
      wall,
      paired,
      showTable,
      pen,
      quiz,
      practicing,
      instrumentOpen,
      reviewing,
    ].some((panel) => panel.value),
);
watch(
  [paired, wall, showTable, pen, quiz, practicing, comparing, reviewing],
  () => {
    ec.pause();
    duo.pause();
    soundDesk.pause();
    heatDesk.pause();
    dropDesk.pause();
    rateDesk.pause();
    ticker.pause();
    rust.pause();
  },
);
watch(showTable, (on) => {
  if (!on) {
    showGraph.value = false;
  }
});
watch(comparing, () => {
  pauseDemo();
  wall.value = false;
  runningModel.value = false;
  quiz.value = false;
  stopCut();
  showTable.value = false;
  deleting.value = false;
});
let timeout = 0;
function hint(value: string) {
  message.value = value;
  clearTimeout(timeout);
  timeout = window.setTimeout(() => {
    message.value = '';
  }, 3500);
}
const step = computed(() => {
  if (!rig.value.mounted) {
    return '安装杠杆';
  }
  if (held.value) {
    return '已扶平 · 待松手';
  }
  if (!ready.value || (empty.value && !settled.value)) {
    return '空杆调平';
  }
  if (empty.value) {
    return '空杆已调平';
  }
  if (!settled.value) {
    return '摆动中';
  }
  if (!measure.value.difference) {
    return '水平平衡';
  }
  return measure.value.difference > 0 ? '左端下沉' : '右端下沉';
});
const help = computed(() => {
  if (pen.value) {
    return '板书中 · 用鼠标画线，点「结束板书」继续实验';
  }
  if (inspecting.value) {
    return '拖动旋转 · 滚轮缩放 · 点「上台操作」继续动手实验';
  }
  if (plan) {
    return plan.hint;
  }
  if (geometry) {
    return '拖橙色截面切割 · 拖空白处转动正方体 · 滚轮缩放';
  }
  if (!rig.value.mounted) {
    return '先把杠杆装到支架的转轴上。';
  }
  if (!ready.value) {
    return '空杆左低，螺母往右调。右低则往左调，观察指针能否回到中线。';
  }
  if (empty.value && !settled.value) {
    return '等待指针稳定后再挂钩码。';
  }
  if (held.value) {
    return '摆好钩码，猜一猜哪边会下沉，再点「松手」验证。';
  }
  return '点孔挂码 · 再点叠加 · 拖钩码换位 · 右键取下一个';
});
function mount() {
  rig.value = { ...rig.value, mounted: true };
}
function trim(delta: number) {
  rig.value = {
    ...rig.value,
    trim: Math.min(3, Math.max(-3, rig.value.trim + delta)),
  };
}
function clearWeights() {
  rig.value = {
    ...rig.value,
    left: { ...rig.value.left, count: 0 },
    right: { ...rig.value.right, count: 0 },
  };
}
function changeCount(side: Side, delta: number) {
  if (delta < 0) {
    rig.value = detach(rig.value, side);
  } else {
    rig.value = hang(rig.value, side, rig.value[side].distance);
  }
}
function place(side: Side, cm: number) {
  rig.value = hang(rig.value, side, cm / spacing, true);
}
function home() {
  meter.value?.home();
  Object.assign(model.value, { yaw: 0.32, pitch: 0.41, zoom: 1 });
}
function reset(emptyDesk = false) {
  held.value = false;
  if (geometry) {
    model.value = { ...startModel };
  } else {
    rig.value = initialBench(emptyDesk);
  }
  home();
  stopCut();
  reveal.value = false;
  pen.value = false;
  chalk.value?.reset();
  message.value = '';
}
// 从顶角向中心推进。停下后可以直接量取本帧，或由学生接着拖。
const cutting = ref(false);
let cutFrame = 0;
function stopCut() {
  cancelAnimationFrame(cutFrame);
  cutting.value = false;
}
function shiftCut(position: number) {
  stopCut();
  model.value = moveModel(model.value, position);
}
function slowCut() {
  if (cutting.value) {
    stopCut();
    return;
  }
  pen.value = false;
  model.value.split = false;
  model.value.open = false;
  const from = model.value.position || 88;
  const start = performance.now();
  cutting.value = true;
  function frame(now: number) {
    const pos =
      Math.sign(from) * Math.max(0, Math.abs(from) - (now - start) / 65);
    model.value = moveModel(model.value, pos);
    if (pos) {
      cutFrame = requestAnimationFrame(frame);
    } else {
      stopCut();
    }
  }
  frame(start);
}
function direction(value: Experiment['direction']) {
  stopCut();
  model.value = {
    ...model.value,
    direction: value,
    split: false,
    open: false,
    position: value === 'oblique' ? 25 : 0,
  };
}
const record = computed<Trial>(() => ({
  plot: submission.value,
  group: cards.value[active.value]?.group ?? group.value,
  slot: active.value,
  question: topic.value,
  prediction: prediction.value.trim(),
  thought: thought.value.trim(),
  note: '',
  rig: rig.value,
  model: model.value,
  inquiry: plan ? inquiry.value : undefined,
  demo: demonstration.value,
  probe: probe.value,
  burette: burette.value,
  spring: spring.value,
  colorTest: colorTest.value,
  cell: cell.value,
  impact: impact.value,
  acoustics: acoustics.value,
  calorimeter: calorimeter.value,
  drop: drop.value,
  kinetics: kinetics.value,
  tape: tape.value,
  corrosion: corrosion.value,
  ray: ray.value,
  scale: scale.value,
  flask: flask.value,
  tank: tank.value,
  rail: rail.value,
  batch: batch.value,
  wiring: board.value,
  estimate: estimate.value,
}));
const data = computed(() => entryData(record.value));
const railFeedback = ref<InstanceType<typeof OpticalFeedback>>();
const canSave = computed(() => {
  if (cell.value) {
    return (
      cellReady(cell.value) &&
      !ecRunning.value &&
      !ecBench.value?.dragging &&
      !ecFeedback.value?.pending
    );
  }
  if (impact.value) {
    return (
      impactReady(impact.value) &&
      !duoRunning.value &&
      !duoBench.value?.dragging &&
      !duoFeedback.value?.pending
    );
  }
  if (acoustics.value) {
    return (
      acousticsReady(acoustics.value) &&
      !soundDeskRunning.value &&
      !soundDeskBench.value?.dragging &&
      !soundDeskFeedback.value?.pending
    );
  }
  if (calorimeter.value) {
    return (
      calorimeterReady(calorimeter.value) &&
      !heatDeskRunning.value &&
      !heatDeskBench.value?.dragging &&
      !heatDeskFeedback.value?.pending
    );
  }
  if (drop.value) {
    return (
      dropReady(drop.value) &&
      !dropDeskRunning.value &&
      !dropDeskBench.value?.dragging &&
      !dropDeskFeedback.value?.pending
    );
  }
  if (kinetics.value) {
    return (
      kineticsReady(kinetics.value) &&
      !rateDeskRunning.value &&
      !rateDeskBench.value?.dragging &&
      !rateDeskFeedback.value?.pending
    );
  }
  if (tape.value) {
    return (
      tapeReady(tape.value) &&
      !tickerRunning.value &&
      !tickerBench.value?.dragging &&
      !tickerFeedback.value?.pending
    );
  }
  if (corrosion.value) {
    return (
      corrosion.value.day > 0 &&
      !rustRunning.value &&
      !rustBench.value?.dragging &&
      !rustFeedback.value?.pending
    );
  }
  if (ray.value) {
    return (
      !ray.value.covered &&
      !rayBench.value?.dragging &&
      !rayFeedback.value?.pending
    );
  }
  if (colorTest.value) {
    return (
      tested(colorTest.value.rows[colorTest.value.selected]) &&
      !flight.value &&
      !colorBench.value?.dragging &&
      !colorFeedback.value?.pending
    );
  }
  if (spring.value) {
    return (
      !vibrating.value &&
      !springBench.value?.dragging &&
      !springFeedback.value?.pending
    );
  }
  if (burette.value) {
    return !dispensing.value && !buretteFeedback.value?.pending;
  }
  if (probe.value) {
    return !probeRunning.value && !probeFeedback.value?.pending;
  }
  if (lock.value) {
    return !!submission.value;
  }
  if (cylinder.value) {
    return !cylinderFeedback.value?.pending && !cylinderBench.value?.moving;
  }
  if (scale.value) {
    return !scaleFeedback.value?.pending && !scaleBench.value?.moving;
  }
  if (flask.value) {
    return !!flask.value.volume && !flaskFeedback.value?.pending;
  }
  if (tank.value) {
    return !tankFeedback.value?.pending;
  }
  if (rail.value) {
    return !railFeedback.value?.pending;
  }
  if (batch.value) {
    return !!batch.value.cursor;
  }
  if (estimate.value) {
    return estimate.value.checked;
  }
  if (board.value) {
    return !!board.value.wires.length;
  }
  if (attempt.value) {
    return attempt.value.checked && !playing.value;
  }
  if (example.value) {
    return complete.value && !playing.value;
  }
  return plan
    ? canRecord(inquiry.value)
    : geometry ||
        (!held.value && ready.value && settled.value && measure.value.loaded);
});
async function save() {
  if (saving.value) {
    return;
  }
  if (!canSave.value) {
    hint(plan?.hint ?? '请在两侧挂好钩码，待杠杆停止摆动再记录。');
    return;
  }
  stopCut();
  runningModel.value = false;
  saving.value = true;
  const saved: Trial = JSON.parse(JSON.stringify(record.value));
  saved.strokes = chalk.value?.strokes.map((line) => ({ ...line })) ?? [];
  saved.guides = guides.value;
  saved.apparatusView = meter.value?.snapshot();
  saved.camera = viewer.value?.snapshot();
  saved.demoCameras = comparison.value?.snapshot();
  saved.benchCamera = bench.value?.snapshot();
  const index = trials.value.length;
  trials.value.push(saved);
  chosen.value = trials.value.length - 1;
  posted.value = saved.group + ' · 已记录第 ' + trials.value.length + ' 次实验';
  pause();
  if (!attempt.value && !customDesk.value) {
    reveal.value = true;
  }
  const trial = trials.value[index];
  try {
    const image = desk.value ? await capture(desk.value, saved.strokes) : '';
    if (trials.value[index] === trial) {
      images.value[index] = image;
    }
  } catch {
    hint('未能截取画面，已保留数据和板书。');
  } finally {
    saving.value = false;
  }
}
function replay(index: number) {
  const trial = trials.value[index];
  if (!trial) {
    return;
  }
  paired.value = false;
  showTable.value = false;
  held.value = false;
  runningModel.value = false;
  if (board.value && !trial.wiring) {
    leaveBoard();
  }
  if (batch.value && !trial.batch) {
    restoreBatch();
  }
  if (rail.value && !trial.rail) {
    restoreRail();
  }
  if (tank.value && !trial.tank) {
    restoreTank();
  }
  ec.pause();
  if (cell.value && !trial.cell) {
    ec.restore();
  }
  duo.pause();
  if (impact.value && !trial.impact) {
    duo.restore();
  }
  soundDesk.pause();
  if (acoustics.value && !trial.acoustics) {
    soundDesk.restore();
  }
  heatDesk.pause();
  if (calorimeter.value && !trial.calorimeter) {
    heatDesk.restore();
  }
  dropDesk.pause();
  if (drop.value && !trial.drop) {
    dropDesk.restore();
  }
  rateDesk.pause();
  if (kinetics.value && !trial.kinetics) {
    rateDesk.restore();
  }
  ticker.pause();
  if (tape.value && !trial.tape) {
    ticker.restore();
  }
  rust.pause();
  if (corrosion.value && !trial.corrosion) {
    rust.restore();
  }
  if (ray.value && !trial.ray) {
    rays.restore();
  }
  if (colorTest.value && !trial.colorTest) {
    colors.restore();
  }
  if (spring.value && !trial.spring) {
    springDesk.restore();
  }
  if (burette.value && !trial.burette) {
    titration.restore();
  }
  if (probe.value && !trial.probe) {
    probeDesk.restore();
  }
  if (scale.value && !trial.scale) {
    scaleDesk.restore();
  }
  if (flask.value && !trial.flask) {
    flaskDesk.restore();
  }
  if (
    example.value &&
    (trial.wiring ||
      trial.batch ||
      trial.rail ||
      trial.tank ||
      trial.flask ||
      trial.probe ||
      trial.burette ||
      trial.spring ||
      trial.colorTest ||
      trial.cell ||
      trial.impact ||
      trial.acoustics ||
      trial.calorimeter ||
      trial.drop ||
      trial.kinetics ||
      trial.tape ||
      trial.corrosion ||
      trial.ray ||
      trial.scale)
  ) {
    switchDemo(-1);
  }
  restoreDemo(trial.demo);
  replayBoard(trial.wiring);
  restoreBatch(trial.batch);
  restoreRail(trial.rail);
  restoreTank(trial.tank);
  flaskDesk.restore(trial.flask);
  scaleDesk.restore(trial.scale);
  probeDesk.restore(trial.probe);
  titration.restore(trial.burette);
  springDesk.restore(trial.spring);
  colors.restore(trial.colorTest);
  ec.restore(trial.cell);
  duo.restore(trial.impact);
  soundDesk.restore(trial.acoustics);
  heatDesk.restore(trial.calorimeter);
  dropDesk.restore(trial.drop);
  rateDesk.restore(trial.kinetics);
  ticker.restore(trial.tape);
  rust.restore(trial.corrosion);
  rays.restore(trial.ray);
  estimate.value = trial.estimate ? { ...trial.estimate } : undefined;
  inspecting.value = !!trial.camera;
  if (trial.demoCameras) {
    const views = trial.demoCameras;
    void nextTick(() => comparison.value?.restore(views));
  }
  guides.value = !!trial.guides;
  if (trial.inquiry) {
    inquiry.value = JSON.parse(JSON.stringify(trial.inquiry));
  }
  rig.value = JSON.parse(JSON.stringify(trial.rig));
  model.value = JSON.parse(JSON.stringify(trial.model));
  const slot =
    trial.slot ?? cards.value.findIndex((c) => c.group === trial.group);
  question.value = trial.question;
  if (slot >= 0 && slot < 13) {
    if (slot >= groups.value) {
      groups.value = slot + 1;
      pool = [];
    }
    select(slot);
  }
  lock.value = trial.plot?.lock;
  source.value = trial.plot?.source ?? 'forecast';
  turn.value++;
  submission.value = trial.plot;
  pause();
  chalk.value?.restore(trial.strokes);
  if (trial.apparatusView) {
    meter.value?.restore(trial.apparatusView);
  }
  if (trial.benchCamera) {
    const view = trial.benchCamera;
    void nextTick(() => bench.value?.restore(view));
  }
  if (trial.camera) {
    const view = trial.camera;
    void nextTick(() => viewer.value?.restore(view));
  }
  pen.value = false;
  chosen.value = index;
  posted.value = '';
  reveal.value = !trial.demo?.attempt;
}
function exportReport() {
  const title = props.lesson.title;
  downloadLesson(
    title + '-本课报告.html',
    lessonReport(title, columns, drafts.value, trials.value, images.value),
    'text/html',
  );
}
function clearTrials() {
  lock.value = undefined;
  source.value = 'forecast';
  newPoint();
  showTable.value = false;
  leaveSpecialDesk();
  restoreDemo();
  clearResponses();
  pool = [];
  nextTrial();
  inspecting.value = false;
  guides.value = false;
  inquiry.value = initialInquiry(props.lesson.scene);
  reset();
  comparing.value = true;
  showTable.value = false;
  trials.value = [];
  images.value = [];
  chosen.value = -1;
  deleting.value = false;
  posted.value = '';
}
function fullscreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void root.value?.requestFullscreen?.();
  }
}
const selected = computed(() => trials.value[chosen.value]);
watch(
  [
    model,
    rig,
    question,
    group,
    prediction,
    thought,
    held,
    inquiry,
    submission,
    rail,
    tank,
    flask,
    probe,
    burette,
    spring,
    colorTest,
    cell,
    impact,
    acoustics,
    calorimeter,
    drop,
    kinetics,
    tape,
    corrosion,
    ray,
    scale,
  ],
  () => {
    posted.value = '';
    if (!comparing.value) {
      chosen.value = -1;
    }
  },
  { deep: true, flush: 'sync' },
);
const formula = computed(() => {
  if (geometry) {
    if (model.value.sphere) {
      return (
        '外接球半径 R = √3 a / 2 ≈ ' +
        ((Math.sqrt(3) * model.value.length) / 2).toFixed(2) +
        ' cm'
      );
    }
    if (section.value.regular) {
      return 'S = 3√3 a² / 4';
    }
    if (model.value.direction === 'horizontal') {
      return 'S = a²';
    }
    return '截面经过 ' + section.value.points.length + ' 个面';
  }
  return measure.value.level ? 'F₁ × l₁ = F₂ × l₂' : '两侧的转动效果不同';
});
</script>

<template>
  <div ref="root" class="podium">
    <CaptureRegion
      v-if="crop"
      :src="crop.src"
      :initial="crop.initial"
      @cancel="cancelCrop"
      @confirm="confirmCrop"
    />
    <div v-if="captureTip" class="capture-tip" role="status">
      {{ captureTip }}
    </div>
    <div class="pc-head">
      <button class="pc-back" @click="$emit('back')">
        <Icon :icon="icons.left" />实验大厅
      </button>
      <small>{{ lesson.stage }} · {{ lesson.subject }}</small>
      <h1 :title="lesson.title">{{ lesson.title }}</h1>
      <div class="timer" :class="{ over: remaining === 0 }">
        <select aria-label="限时" v-model.number="seconds" @change="resetTime">
          <option v-for="v in [30, 60, 90, 120, 180]" :key="v" :value="v">
            {{ v }} 秒
          </option>
        </select>
        <b>{{ clock }}</b>
        <button @click="toggleTimer">{{ running ? '暂停' : '计时' }}</button>
        <button aria-label="重置计时" @click="resetTime">
          <Icon :icon="icons.reset" />
        </button>
      </div>
      <button
        v-if="
          !reviewing &&
          !paired &&
          !showTable &&
          !wall &&
          !quiz &&
          (!practicing || investigating) &&
          reviewCount < 2
        "
        class="capture-trigger"
        :disabled="capturing"
        aria-label="框选截图"
        title="截取当前实验，拖动调整选区，按 Enter 加入讲评"
        @click="take(root, cards.find((c) => c.slot === active)?.group ?? '')"
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5" />
          <rect x="7" y="7" width="10" height="10" rx="1" />
        </svg>
        <span>{{ capturing ? '取图中' : '框选截图' }}</span>
      </button>
      <button
        class="review-trigger"
        :disabled="capturing"
        :aria-pressed="reviewing"
        title="截图后按 Ctrl + V 直接进入讲评，图片仅保留在本课"
        @click="toggleReview"
      >
        {{ reviewing ? '返回课堂' : '截图讲评' }}
        <span
          v-if="reviewCount && !reviewing"
          aria-hidden="true"
          class="review-count"
          >{{ reviewCount }}</span
        >
      </button>
      <template v-if="!reviewing">
        <button
          v-if="
            deskInstrument &&
            !paired &&
            !wall &&
            !showTable &&
            !pen &&
            !quiz &&
            !practicing
          "
          :aria-pressed="instrumentOpen"
          class="pc-action"
          @click="togglePractice('instrument')"
        >
          {{ instrumentOpen ? '返回实验' : deskInstrument.label }}
        </button>
        <button
          v-if="
            lesson.stage === '高中' &&
            !paired &&
            !wall &&
            !showTable &&
            !pen &&
            !quiz &&
            !instrumentOpen &&
            (!practicing || investigating)
          "
          :aria-pressed="investigating"
          class="investigate-toggle"
          @click="togglePractice('investigation')"
        >
          {{ investigating ? '返回实验' : '小组探究' }}
        </button>
        <button
          v-if="
            !paired &&
            !wall &&
            !showTable &&
            !pen &&
            !quiz &&
            !instrumentOpen &&
            !investigating
          "
          :aria-pressed="practicing"
          class="class-exercises"
          @click="togglePractice('exercise')"
        >
          {{ practicing ? '返回实验' : '随堂练习' }}
        </button>
        <button
          v-if="
            !practicing &&
            !instrumentOpen &&
            offline &&
            plan &&
            !wall &&
            !showTable &&
            !paired
          "
          @click="
            pauseDemo();
            quiz = !quiz;
            quizAnswer = -1;
            runningModel = false;
          "
        >
          {{ quiz ? '回到讲台' : '课堂自测' }}
        </button>
        <button
          v-else-if="!practicing && !instrumentOpen && (!offline || !plan)"
          class="outlined"
          @click="
            pause();
            $emit('practice');
          "
        >
          自由探索与挑战
        </button>
      </template>
      <button class="pc-action" @click="fullscreen">
        <Icon :icon="icons.fullscreen" />全屏授课
      </button>
    </div>
    <PairedTrials
      v-if="paired"
      v-show="!reviewing"
      :trials="trials"
      :images="images"
      :columns="columns"
      @close="paired = false"
      @replay="replay"
    />
    <KeepAlive>
      <PictureReview
        v-if="reviewing"
        ref="pictures"
        :lesson="lesson"
        :groups="cards"
        :active="active"
        :images="images"
        :trials="trials"
        @count="reviewCount = $event"
      />
      <InvestigationBench
        v-else-if="investigating"
        :lesson="lesson"
        :groups="cards"
        :active="active"
        @select="select"
      />
      <PracticeBoard v-else-if="practicing" :lesson="lesson" :groups="cards" />
      <component
        :is="deskInstrument.component"
        v-else-if="instrumentOpen && deskInstrument"
        :lesson="lesson"
        :groups="cards"
        :active="active"
        @select="select"
      />
    </KeepAlive>
    <div
      v-show="!paired && !practicing && !instrumentOpen && !reviewing"
      class="pc-layout"
    >
      <ClassGraph
        v-if="showTable && showGraph && plotSeries.length"
        v-model:selected="chosen"
        v-model:covered="hideModels"
        :series="plotSeries"
        @replay="replay"
        @close="showTable = false"
        @table="showGraph = false"
      />
      <section v-else-if="showTable" class="desk class-data">
        <div class="line">
          <h2>各组实验对照</h2>
          <button @click="showTable = false">回到实验台</button>
        </div>
        <p>点小组名复现实验，看看哪一个条件改变了。</p>
        <b v-for="line in focalSummary(trials)" :key="line">{{ line }}</b>
        <b v-if="collection">{{ collection }}</b>
        <b v-if="preparation">{{ preparation }}</b>
        <b v-if="temperatures">{{ temperatures }}</b>
        <b v-if="titrations">{{ titrations }}</b>
        <b v-if="springStats">{{ springStats }}</b>
        <b v-if="colorStats">{{ colorStats }}</b>
        <b v-if="ecStats">{{ ecStats }}</b>
        <b v-if="duoStats">{{ duoStats }}</b>
        <b v-if="soundDeskStats">{{ soundDeskStats }}</b>
        <b v-if="heatDeskStats">{{ heatDeskStats }}</b>
        <b v-if="dropDeskStats">{{ dropDeskStats }}</b>
        <b v-if="rateDeskStats">{{ rateDeskStats }}</b>
        <b v-if="tickerStats">{{ tickerStats }}</b>
        <b v-if="rustStats">{{ rustStats }}</b>
        <b v-if="rayStats">{{ rayStats }}</b>
        <b v-if="weighingSummary">{{ weighingSummary }}</b>
        <div class="scroll-table">
          <table>
            <thead>
              <tr>
                <th>上台小组</th>
                <th v-for="label in tableColumns" :key="label">
                  {{ label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, i) in summary"
                :key="i"
                :class="{ chosen: i === chosen }"
              >
                <td>
                  <button @click="replay(i)">
                    {{ i + 1 }} · {{ trials[i]?.group }}
                  </button>
                </td>
                <td v-for="(value, j) in row" :key="j">{{ value }}</td>
              </tr>
            </tbody>
          </table>
          <div v-if="selected" class="recap">
            <b>{{ selected.group }} · {{ selected.question }}</b>
            <p v-if="selected.prediction">
              最初猜想 · {{ selected.prediction }}
            </p>
            <p v-if="selected.thought">实验观察 · {{ selected.thought }}</p>
            <p v-if="selected.note">老师点评 · {{ selected.note }}</p>
          </div>
        </div>
      </section>
      <ResponseWall
        v-if="wall"
        v-model:masked="covered"
        :active="active"
        :cards="cards"
        :filled="filled"
        :history="history"
        :topic="topic"
        @close="toggleWall"
        @pick="choose"
        @revisit="revisit"
      />
      <section v-show="!showTable && !wall" class="desk">
        <div ref="desk" class="apparatus">
          <CellBench
            v-if="cell && !inspecting"
            ref="ecBench"
            :state="cell"
            :phase="ecPhase"
            :playing="ecRunning"
            :show="reveal"
            :active="benchActive"
            @act="ec.act"
          />
          <ImpactBench
            v-else-if="impact && !inspecting"
            ref="duoBench"
            :state="impact"
            :phase="duoPhase"
            :playing="duoRunning"
            :show="reveal"
            :active="benchActive"
            @act="duo.act"
          />
          <AcousticsBench
            v-else-if="acoustics && !inspecting"
            ref="soundDeskBench"
            :state="acoustics"
            :phase="soundDeskPhase"
            :playing="soundDeskRunning"
            :show="reveal"
            :active="benchActive"
            @act="soundDesk.act"
          />
          <CalorimeterBench
            v-else-if="calorimeter && !inspecting"
            ref="heatDeskBench"
            :state="calorimeter"
            :phase="heatDeskPhase"
            :playing="heatDeskRunning"
            :show="reveal"
            :active="benchActive"
            @act="heatDesk.act"
          />
          <DropBench
            v-else-if="drop && !inspecting"
            ref="dropDeskBench"
            :state="drop"
            :phase="dropDeskPhase"
            :playing="dropDeskRunning"
            :show="reveal"
            :active="benchActive"
            @act="dropDesk.act"
          />
          <KineticsBench
            v-else-if="kinetics && !inspecting"
            ref="rateDeskBench"
            :state="kinetics"
            :phase="rateDeskPhase"
            :playing="rateDeskRunning"
            :show="reveal"
            :active="benchActive"
            @act="rateDesk.act"
          />
          <TapeBench
            v-else-if="tape && !inspecting"
            ref="tickerBench"
            :state="tape"
            :phase="tickerPhase"
            :playing="tickerRunning"
            :show="reveal"
            :active="benchActive"
            @act="ticker.act"
          />
          <RustBench
            v-else-if="corrosion && !inspecting"
            ref="rustBench"
            :state="corrosion"
            :phase="rustPhase"
            :playing="rustRunning"
            :show="reveal"
            :active="benchActive"
            @act="rust.act"
          />
          <RayBench
            v-else-if="ray && !inspecting"
            ref="rayBench"
            :state="ray"
            :show="reveal"
            :active="benchActive"
            @act="rays.act"
          />
          <ColorBench
            v-else-if="colorTest && !inspecting"
            ref="colorBench"
            :state="colorTest"
            :flight="flight"
            :guess="colorFeedback?.band"
            :show="reveal"
            :active="benchActive"
            @act="colors.act"
            @pick="colorFeedback?.pick($event)"
            @hint="hint"
          />
          <SpringBench
            v-else-if="spring && !inspecting"
            ref="springBench"
            :state="spring"
            :position="stretch"
            :moving="vibrating"
            :show="reveal"
            :active="benchActive"
            @act="springDesk.act"
            @hint="hint"
          />
          <BuretteBench
            v-else-if="burette && !inspecting"
            ref="buretteBench"
            :state="burette"
            :running="flowing"
            :show="reveal"
            :active="benchActive"
            @open="titration.open"
            @pause="titration.pause"
            @shake="titration.act({ kind: 'shake' })"
          />
          <ProbeBench
            v-else-if="probe && !inspecting"
            :probe="probe"
            :running="probeRunning"
            :show="reveal"
            :active="benchActive"
            @act="probeDesk.act"
          />
          <CylinderBench
            v-else-if="cylinder && !inspecting"
            ref="cylinderBench"
            :state="cylinder"
            :show="reveal"
            :active="benchActive"
            @act="scaleDesk.editCylinder"
          />
          <ScaleBench
            v-else-if="scale && !inspecting"
            ref="scaleBench"
            :state="scale"
            :active="benchActive && !scale.blind"
            @act="scaleDesk.act"
          />
          <FlaskBench
            v-else-if="flask && !inspecting"
            :flask="flask"
            :observing="observingFlask"
            :show="reveal"
            :active="benchActive"
            @act="flaskDesk.act"
          />
          <OverflowBench
            v-else-if="tank && !inspecting"
            :tank="tank"
            :show="reveal"
            :active="benchActive"
            @edit="editTank"
          />
          <OpticalBench
            v-else-if="rail && !inspecting"
            :rail="rail"
            :active="benchActive"
            @edit="editRail"
          />
          <Viewer
            v-else-if="
              (rail ||
                batch ||
                tank ||
                flask ||
                scale ||
                probe ||
                burette ||
                spring ||
                colorTest ||
                ray ||
                corrosion ||
                impact ||
                acoustics ||
                calorimeter ||
                drop ||
                kinetics ||
                tape ||
                cell) &&
              inspecting
            "
            ref="viewer"
            :burette="burette"
            :spring="spring"
            :color-test="colorTest"
            :ray="ray"
            :cell="cell"
            :cell-phase="ecPhase"
            :impact="impact"
            :impact-phase="duoPhase"
            :acoustics="acoustics"
            :acoustics-phase="soundDeskPhase"
            :calorimeter="calorimeter"
            :calorimeter-phase="heatDeskPhase"
            :drop="drop"
            :drop-phase="dropDeskPhase"
            :kinetics="kinetics"
            :kinetics-phase="rateDeskPhase"
            :tape="tape"
            :tape-phase="tickerPhase"
            :corrosion="corrosion"
            :rust-phase="rustPhase"
            :flight="flight"
            :stretch="stretch"
            :probe="probe"
            :scale="scale"
            :flask="flask"
            :tank="tank"
            :scene="lesson.scene"
            :sample="tray"
            :rail="rail"
            :value="batch?.cursor ?? 0"
            @unavailable="fallback"
          />
          <SaltBench
            v-else-if="batch && tray"
            :tray="tray"
            :batch="batch"
            :show="showMass"
            :active="benchActive"
            @act="act"
            @hint="hint"
          />
          <Dials
            v-else-if="estimate && electrical"
            :estimate="estimate"
            :reading="electrical"
          />
          <WiringBench
            v-else-if="board && electrical"
            :board="board"
            :reading="electrical"
            :active="benchActive"
            :cutting="removing"
            :masked="masked"
            :highlight="highlight"
            :show-current="showCurrent"
            @change="wireEdit"
            @slide="slide"
            @hint="hint"
          />
          <Instrument
            v-else-if="
              attempt &&
              task &&
              verdict &&
              example &&
              !['quantity', 'bench'].includes(task.kind)
            "
            :key="demoIndex"
            :task="task"
            :example="example"
            :attempt="attempt"
            :progress="playing ? progress : 0"
            :verdict="verdict"
            @edit="adjust"
          />
          <MistakeComparison
            v-else-if="example"
            ref="comparison"
            :key="demoIndex"
            :attempt="attempt"
            :passed="verdict?.pass"
            :example="example"
            :progress="progress"
            :fixed="fixed"
            :inquiry="inquiry"
          />
          <template v-else-if="plan">
            <template v-if="course">
              <CourseDesk
                v-if="!inspecting"
                ref="bench"
                :topic="course"
                :panel="plotPanel"
                :revealed="reveal"
                :preview="
                  offline
                    ? (lesson as Lesson & { preview?: string }).preview
                    : undefined
                "
                v-model="inquiry"
                v-model:running="runningModel"
              />
            </template>
            <ScienceBench
              v-else-if="science"
              v-show="!inspecting"
              v-model="inquiry"
              v-model:running="runningModel"
              :revealed="reveal"
            />
            <CultureBench v-else v-show="!inspecting" v-model="inquiry" />
            <Viewer
              v-if="inspecting"
              ref="viewer"
              :scene="lesson.scene"
              :value="inquiry.value"
              :inquiry="inquiry"
              @unavailable="fallback"
            />
            <div
              class="watch-face"
              v-if="inspecting && lesson.scene === 'pendulum'"
            >
              {{ inquiry.elapsed.toFixed(2) }} s
            </div>
          </template>
          <Stage
            v-else-if="geometry"
            :geometry="true"
            :section="section"
            :position="model.position"
            :extras="{
              open: model.open,
              split: model.split,
              labels: model.labels,
              sphere: model.sphere,
              trace: 1,
            }"
            :left="model.left"
            :right="model.right"
            :arrows="false"
            :yaw="model.yaw"
            :pitch="model.pitch"
            :zoom="model.zoom"
            @move="shiftCut"
            @pointerdown="stopCut"
            @rotate="(yaw, pitch) => Object.assign(model, { yaw, pitch })"
            @scale="
              (delta) =>
                (model.zoom = Math.max(
                  0.62,
                  Math.min(1.55, model.zoom + delta),
                ))
            "
          />
          <ApparatusView
            v-else
            ref="meter"
            v-model="rig"
            :locked="pen || (ready && empty && !settled)"
            :guides="guides"
            :held="held"
            @settled="settled = $event"
            @message="hint"
          />
          <Chalk ref="chalk" :enabled="pen" />
          <div v-if="cell && inspecting" class="ribbon">
            <i></i>{{ ecTasks[cell.task]?.[0] }} ·
            {{
              cell.task < 2
                ? `${cell.history.length} 轮`
                : `${cell.history.length * 30} s`
            }}
          </div>
          <div v-if="impact && inspecting" class="ribbon">
            <i></i>{{ duoTasks[impact.task]?.[0] }} ·
            {{ impactSeconds(impact.tick).toFixed(2) }} s
          </div>
          <div v-if="acoustics && inspecting" class="ribbon">
            <i></i>{{ soundDeskTasks[acoustics.task]?.[0] }} ·
            {{
              `${acousticsStamp(acoustics)} · ${acousticsReading(acoustics)}`
            }}
          </div>
          <div v-if="calorimeter && inspecting" class="ribbon">
            <i></i>{{ heatDeskTasks[calorimeter.task]?.[0] }} ·
            {{
              `${calorimeterStamp(calorimeter)} · ${calorimeterReading(calorimeter)}`
            }}
          </div>
          <div v-if="drop && inspecting" class="ribbon">
            <i></i>{{ dropDeskTasks[drop.task]?.[0] }} ·
            {{ drop.task === 1 ? dropReading(drop) : dropStamp(drop) }}
          </div>
          <div v-if="kinetics && inspecting" class="ribbon">
            <i></i>{{ rateDeskTasks[kinetics.task]?.[0] }} ·
            {{ kineticsStamp(kinetics) }}
          </div>
          <div v-if="tape && inspecting" class="ribbon">
            <i></i>{{ tickerTasks[tape.task]?.[0] }} ·
            {{ tapeSeconds(tape.tick).toFixed(2) }} s
          </div>
          <div v-if="corrosion && inspecting" class="ribbon">
            <i></i>{{ rustTasks[corrosion.task]?.[0] }} · 第
            {{ corrosion.day }} 天
          </div>
          <div v-if="ray && inspecting" class="ribbon">
            <i></i>{{ rayMedium(ray) }} ·
            {{ ray.covered ? '预测光路' : '全景可测角' }}
          </div>
          <div v-if="colorTest && inspecting" class="ribbon">
            <i></i>{{ cupLabel(colorTest.selected) }} ·
            {{ flight ? '正在滴样' : '全景可比色' }}
          </div>
          <div v-if="spring && inspecting" class="ribbon">
            <i></i>{{ instrument(spring) }} ·
            <template v-if="vibrating">振动中</template>
            <template v-else-if="reveal || readSpring(spring).blocked">{{
              readSpring(spring).status
            }}</template>
            <template v-else>已稳定</template>
          </div>
          <div v-if="burette && inspecting" class="ribbon">
            <i></i>{{ readBurette(burette).color }} ·
            {{ flowing ? '滴加中' : '已停滴' }}
          </div>
          <div v-if="probe && inspecting" class="ribbon">
            <i></i>{{ timeText(probe.elapsed) }}
          </div>
          <div v-if="cylinder && inspecting" class="ribbon">
            <i></i>量筒 · {{ sight(cylinder.eye) }}
          </div>
          <div v-else-if="scale && inspecting" class="ribbon">
            <i></i>{{ scaleDirection(scale) }} · 游码
            {{ (scale.rider / 5).toFixed(1) }} g
          </div>
          <div v-if="flask && inspecting" class="ribbon">
            <i></i>{{ flaskNumber(flask.volume) }} mL · {{ sight(flask.eye) }}
          </div>
          <div v-if="tank && tankReading && inspecting" class="ribbon">
            <i></i>{{ newtons(tankReading.tension) }} ·
            {{ tank.cup ? `${tankNumber(tankReading.scale)} g` : '小杯已取走' }}
          </div>
          <div v-if="optics && inspecting" class="ribbon">
            <i></i>{{ optics.state }}
          </div>
          <div v-if="batch && tray && inspecting" class="ribbon">
            <i></i>{{ saltStatus(tray) }}
            <template v-if="tray.stage === 'dish'">
              · {{ grams(tray.wet) }}</template
            >
          </div>
          <div
            v-if="!customDesk || estimate"
            class="ribbon"
            :class="{ balanced: !plan && !geometry && step === '水平平衡' }"
          >
            <i></i><template v-if="estimate">看刻度 · 估读示数</template>
            <template v-else-if="example">虚拟演示 · 请勿实操</template>
            <template v-else>{{
              plan?.label ?? (geometry ? '立体几何' : step)
            }}</template>
          </div>
          <div class="tools">
            <button
              v-if="ec.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!cell"
              @click="switchCell(cell ? undefined : ec.first)"
            >
              {{ cell ? '返回原实验' : '金属实操' }}
            </button>
            <button
              v-if="cell"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '金属分析' }}
            </button>
            <button
              v-if="duo.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!impact"
              @click="switchImpact(impact ? undefined : duo.first)"
            >
              {{ impact ? '返回原实验' : '碰撞实操' }}
            </button>
            <button
              v-if="impact"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '碰撞分析' }}
            </button>
            <button
              v-if="soundDesk.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!acoustics"
              @click="switchAcoustics(acoustics ? undefined : soundDesk.first)"
            >
              {{ acoustics ? '返回原实验' : '声波实操' }}
            </button>
            <button
              v-if="acoustics"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '声波分析' }}
            </button>
            <button
              v-if="heatDesk.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!calorimeter"
              @click="
                switchCalorimeter(calorimeter ? undefined : heatDesk.first)
              "
            >
              {{ calorimeter ? '返回原实验' : '量热实操' }}
            </button>
            <button
              v-if="calorimeter"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '量热分析' }}
            </button>
            <button
              v-if="dropDesk.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!drop"
              @click="switchDrop(drop ? undefined : dropDesk.first)"
            >
              {{ drop ? '返回原实验' : '落体实操' }}
            </button>
            <button
              v-if="drop"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '落体分析' }}
            </button>
            <button
              v-if="rateDesk.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!kinetics"
              @click="switchKinetics(kinetics ? undefined : rateDesk.first)"
            >
              {{ kinetics ? '返回原实验' : '速率实操' }}
            </button>
            <button
              v-if="kinetics"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '速率分析' }}
            </button>
            <button
              v-if="ticker.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!tape"
              @click="switchTape(tape ? undefined : ticker.first)"
            >
              {{ tape ? '返回原实验' : '纸带实操' }}
            </button>
            <button
              v-if="tape"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '纸带分析' }}
            </button>
            <button
              v-if="rust.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!corrosion"
              @click="switchRust(corrosion ? undefined : rust.first)"
            >
              {{ corrosion ? '返回原实验' : '锈蚀实操' }}
            </button>
            <button
              v-if="corrosion"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '锈蚀分析' }}
            </button>
            <button
              v-if="rays.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!ray"
              @click="switchRay(ray ? undefined : rays.first)"
            >
              {{ ray ? '返回原实验' : '光路实操' }}
            </button>
            <button v-if="ray" :aria-pressed="reveal" @click="rays.analyze">
              {{ reveal ? '收起分析' : '光路分析' }}
            </button>
            <button
              v-if="colors.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!colorTest"
              @click="switchColor(colorTest ? undefined : colors.first)"
            >
              {{ colorTest ? '返回原实验' : '比色实操' }}
            </button>
            <button
              v-if="colorTest"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '比色分析' }}
            </button>
            <button
              v-if="springDesk.first !== undefined && !example"
              class="wiring-toggle"
              :aria-pressed="!!spring"
              @click="switchSpring(spring ? undefined : springDesk.first)"
            >
              {{ spring ? '返回原实验' : '弹簧实操' }}
            </button>
            <button
              v-if="spring"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '弹簧分析' }}
            </button>
            <button
              v-if="buretteChoices.length && !example"
              class="wiring-toggle"
              :aria-pressed="!!burette"
              @click="switchBurette(burette ? undefined : buretteChoices[0])"
            >
              {{ burette ? '返回原实验' : '滴定实操' }}
            </button>
            <button
              v-if="burette"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '滴定分析' }}
            </button>
            <button
              v-if="
                probeDesk.first !== undefined && !example && !scale && !flask
              "
              class="wiring-toggle"
              :aria-pressed="!!probe"
              @click="switchProbe(probe ? undefined : probeDesk.first)"
            >
              {{ probe ? '返回原实验' : '温度计实操' }}
            </button>
            <button
              v-if="probe"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '测温分析' }}
            </button>
            <button
              v-if="lesson.scene === 'density' && !example && !scale"
              class="wiring-toggle"
              @click="switchScale(5)"
            >
              量筒排水
            </button>
            <button
              v-if="scaleChoices.length && !example && !flask && !probe"
              class="wiring-toggle"
              :aria-pressed="!!scale"
              @click="switchScale(scale ? undefined : scaleChoices[0])"
            >
              <Icon :icon="icons.cube" /><template v-if="scale"
                >返回原实验</template
              ><template v-else-if="lesson.scene === 'meniscus'"
                >量筒实操</template
              ><template v-else>天平称量</template>
            </button>
            <button
              v-if="
                cylinder?.proof ||
                (scale?.task === 3 && readScale(scale).standard)
              "
              class="wiring-toggle"
              :disabled="
                scaleBench?.moving ||
                scaleFeedback?.pending ||
                cylinderFeedback?.pending ||
                cylinderBench?.moving
              "
              @click="transferScale"
            >
              {{ cylinder ? '回看天平' : '转入量筒' }}
            </button>
            <button
              v-if="scale && !inspecting && canReadScale(scale)"
              :aria-pressed="!!scale.blind"
              :disabled="scaleBench?.moving"
              @click="
                reveal = false;
                scaleDesk.act({ kind: 'blind' });
              "
            >
              {{ scale.blind ? '返回称量' : '放大读数' }}
            </button>
            <button
              v-if="scale && !scale.blind"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '读数分析' }}
            </button>
            <button
              v-if="flaskDesk.enabled && !example && !scale && !probe"
              class="wiring-toggle"
              :aria-pressed="!!flask"
              @click="switchFlask(flask ? undefined : flaskDesk.first)"
            >
              <Icon :icon="icons.cube" />{{
                flask ? '返回原实验' : '容量瓶定容'
              }}
            </button>
            <button
              v-if="flask && flask.volume >= 247 && !inspecting"
              :aria-pressed="observingFlask"
              @click="switchSight"
            >
              {{ observingFlask ? '展开剖面' : '只看液面' }}
            </button>
            <button
              v-if="flask && !observingFlask"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '定容分析' }}
            </button>
            <button
              v-if="tankTask >= 0 && !example"
              class="wiring-toggle"
              :aria-pressed="!!tank"
              @click="switchTank(tank ? undefined : tankTask)"
            >
              <Icon :icon="icons.cube" />{{
                tank ? '返回原实验' : '溢水杯实验'
              }}
            </button>
            <button
              v-if="tank"
              :aria-pressed="reveal"
              @click="reveal = !reveal"
            >
              {{ reveal ? '收起分析' : '受力分析' }}
            </button>
            <button
              v-if="hasRail && !example"
              class="wiring-toggle"
              :aria-pressed="!!rail"
              @click="switchRail(rail ? undefined : 0)"
            >
              <Icon :icon="icons.cube" />{{
                rail ? '返回原实验' : '自由光具座'
              }}
            </button>
            <button
              v-if="hasSalt && !example"
              class="wiring-toggle"
              :aria-pressed="!!batch"
              @click="toggleSalt"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M3 3h18l-8 10v6l-2 2v-8zM7 8h10" />
              </svg>
              {{ batch ? '返回原实验' : '粗盐提纯' }}
            </button>
            <button
              v-if="
                batch ||
                rail ||
                tank ||
                probe ||
                burette ||
                spring ||
                colorTest ||
                ray ||
                cell ||
                impact ||
                acoustics ||
                calorimeter ||
                drop ||
                kinetics ||
                tape ||
                corrosion ||
                (scale && !scale.blind) ||
                (flask && !observingFlask)
              "
              class="hold"
              :aria-pressed="inspecting"
              @click="switchView"
            >
              <Icon :icon="icons.cube" />{{
                inspecting ? '全景操作' : '3D 近看'
              }}
            </button>
            <button
              v-if="rail && optics?.canCompare && !inspecting"
              :aria-pressed="!!rail.virtual"
              @click="editRail({ ...rail, virtual: !rail.virtual })"
            >
              {{ rail.virtual ? '看光屏' : '虚像示意' }}
            </button>
            <button
              v-if="batch && !inspecting"
              :aria-pressed="showMass"
              @click="showMass = !showMass"
            >
              {{ showMass ? '收起质量' : '质量去向' }}
            </button>
            <button
              v-if="wireGoal && !example"
              class="wiring-toggle"
              :aria-pressed="!!board"
              @click="openBoard(board ? undefined : wireGoal)"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <circle cx="5" cy="6" r="3" />
                <circle cx="19" cy="18" r="3" />
                <path d="M8 6h9a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h9" />
              </svg>
              {{ board ? '返回原实验' : '自由接线' }}
            </button>
            <button
              v-if="board && !estimate"
              :aria-pressed="masked"
              @click="masked = !masked"
            >
              {{ masked ? '显示读数' : '遮住读数' }}
            </button>
            <button
              v-if="board"
              :aria-pressed="!!estimate"
              @click="toggleDials"
            >
              {{ estimate ? '返回接线' : '读表练习' }}
            </button>
            <button
              v-if="options.length && !customDesk"
              class="practice-toggle"
              :aria-pressed="!!attempt"
              @click="switchDemo(Math.max(0, demoIndex), !attempt)"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
                <path d="M8 3v6m8 0v6m-6 0v6" stroke-width="4" />
              </svg>
              {{ attempt ? '教师演示' : '动手排错' }}
            </button>
            <button
              v-if="options.length && !customDesk"
              class="fault-toggle"
              :aria-pressed="!!example"
              @click="switchDemo(example ? -1 : 0)"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M12 3 2 21h20L12 3ZM12 9v5m0 2v2" />
              </svg>
              {{ example ? '返回正常实验' : '错误演示' }}
            </button>
            <button
              v-if="plan && !example && !customDesk"
              class="hold"
              :aria-pressed="inspecting"
              @click="switchView"
            >
              <Icon :icon="icons.cube" />{{
                inspecting ? '上台操作' : '3D 观察'
              }}
            </button>
            <button v-if="inspecting" @click="viewer?.reset()">重置视角</button>
            <button
              v-if="!example && !plan && !geometry && normal"
              class="hold"
              :aria-pressed="held"
              @click="
                held = !held;
                reveal = false;
              "
            >
              {{ held ? '松手' : '扶平' }}
            </button>
            <button
              v-if="geometry"
              :aria-pressed="model.sphere"
              @click="
                model.sphere = !model.sphere;
                model.open = false;
                model.split = false;
              "
            >
              外接球
            </button>
            <button
              :aria-pressed="pen"
              @click="
                stopCut();
                pauseDemo();
                pen = !pen;
              "
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <path d="M4 16 16 4l4 4L8 20H4zM13 7l4 4M11 20h10" /></svg
              >{{ pen ? '结束板书' : '板书' }}
            </button>
            <button
              v-if="!example && !plan && !geometry"
              :aria-pressed="guides"
              @click="guides = !guides"
            >
              标注
            </button>
            <button
              v-else-if="geometry"
              :aria-pressed="model.labels"
              @click="model.labels = !model.labels"
            >
              标注
            </button>
            <button v-if="!example && !plan" title="正面观察" @click="home">
              <Icon :icon="icons.cube" />正视
            </button>
          </div>
          <div class="quiz" v-if="quiz && activity">
            <h2>{{ activity.question }}</h2>
            <div class="line">
              <button
                v-for="(choice, i) in activity.choices"
                :key="choice"
                :aria-pressed="quizAnswer === i"
                @click="quizAnswer = i"
              >
                {{ choice }}
              </button>
            </div>
            <p v-if="quizAnswer >= 0" role="status">
              {{
                quizAnswer === activity.correct
                  ? '回答正确！'
                  : '再观察模型，想想其他选项。'
              }}
            </p>
            <button class="pc-action" @click="quiz = false">继续操作</button>
          </div>
          <div v-if="message" class="toast" role="status">{{ message }}</div>
          <div v-if="lock && !inspecting && !pen" class="help">
            选一个固定条件 · 换组改变另一项 · 先填数再核对
          </div>
          <div v-else-if="!pen && !example && !customDesk" class="help">
            {{ help }}
          </div>
          <div
            v-if="
              !pen &&
              (batch ||
                rail ||
                tank ||
                flask ||
                scale ||
                probe ||
                burette ||
                spring ||
                colorTest ||
                ray ||
                corrosion ||
                impact ||
                acoustics ||
                calorimeter ||
                drop ||
                kinetics ||
                tape ||
                cell) &&
              inspecting
            "
            class="help"
          >
            拖动旋转 · 滚轮缩放 · 下方可继续操作
          </div>
        </div>
        <div class="question">
          <b>课堂提问</b><span>{{ question || '自由探究' }}</span>
        </div>
        <CellControls
          v-if="cell"
          :state="cell"
          :playing="ecRunning"
          :has-start="!!ecStart"
          @act="ec.act"
          @play="ec.play"
          @task="switchCell"
          @remember="keepCell"
          @reset="nextTrial()"
        />
        <ImpactControls
          v-else-if="impact"
          :state="impact"
          :playing="duoRunning"
          :has-start="!!duoStart"
          @act="duo.act"
          @play="duo.play"
          @task="switchImpact"
          @remember="keepImpact"
          @reset="nextTrial()"
        />
        <AcousticsControls
          :editing="!!soundDeskFeedback?.pending"
          :active="benchActive"
          v-else-if="acoustics"
          :state="acoustics"
          :playing="soundDeskRunning"
          :has-start="!!soundDeskStart"
          @act="soundDesk.act"
          @play="soundDesk.play"
          @task="switchAcoustics"
          @remember="keepAcoustics"
          @reset="nextTrial()"
        />
        <CalorimeterControls
          v-else-if="calorimeter"
          :state="calorimeter"
          :playing="heatDeskRunning"
          :has-start="!!heatDeskStart"
          @act="heatDesk.act"
          @play="heatDesk.play"
          @task="switchCalorimeter"
          @remember="keepCalorimeter"
          @reset="nextTrial()"
        />
        <DropControls
          v-else-if="drop"
          :state="drop"
          :playing="dropDeskRunning"
          :has-start="!!dropDeskStart"
          @act="dropDesk.act"
          @play="dropDesk.play"
          @task="switchDrop"
          @remember="keepDrop"
          @reset="nextTrial()"
        />
        <KineticsControls
          v-else-if="kinetics"
          :state="kinetics"
          :playing="rateDeskRunning"
          :has-start="!!rateDeskStart"
          @act="rateDesk.act"
          @play="rateDesk.play"
          @task="switchKinetics"
          @remember="keepKinetics"
          @reset="nextTrial()"
        />
        <TapeControls
          v-else-if="tape"
          :state="tape"
          :playing="tickerRunning"
          :has-start="!!tickerStart"
          @act="ticker.act"
          @play="ticker.play"
          @task="switchTape"
          @remember="keepTape"
          @reset="nextTrial()"
        />
        <RustControls
          v-else-if="corrosion"
          :state="corrosion"
          :playing="rustRunning"
          :has-start="!!rustStart"
          @act="rust.act"
          @play="rust.play"
          @task="switchRust"
          @remember="keepRust"
          @reset="nextTrial()"
        />
        <RayControls
          v-else-if="ray"
          :state="ray"
          :has-start="!!rayStart"
          @act="rays.act"
          @task="switchRay"
          @remember="keepRay"
          @reset="nextTrial()"
        />
        <ColorControls
          v-else-if="colorTest"
          :state="colorTest"
          :busy="!!flight"
          :has-start="!!colorStart"
          @act="colors.act"
          @remember="keepColor"
          @task="switchColor"
          @reset="nextTrial()"
        />
        <SpringControls
          v-else-if="spring"
          :state="spring"
          :has-start="!!springStart"
          :moving="vibrating"
          @act="springDesk.act"
          @task="switchSpring"
          @remember="keepSpring"
          @settle="springDesk.settle"
          @reset="nextTrial()"
          @hint="hint"
        />
        <BuretteControls
          v-else-if="burette"
          :state="burette"
          :has-start="!!buretteStart"
          :choices="buretteChoices"
          :running="flowing"
          @act="titration.act"
          @task="switchBurette"
          @open="titration.open"
          @pause="titration.pause"
          @remember="keepBurette"
          @reset="nextTrial()"
        />
        <ProbeControls
          v-else-if="probe"
          :probe="probe"
          :running="probeRunning"
          :has-start="!!probeStart"
          @task="switchProbe"
          @act="probeDesk.act"
          @toggle="probeDesk.toggle"
          @reset="nextTrial()"
          @remember="keepProbe"
        />
        <CylinderControls
          v-else-if="cylinder"
          :state="cylinder"
          :has-start="!!scaleStart"
          :moving="!!cylinderBench?.moving"
          @act="scaleDesk.editCylinder"
          @remember="keepScale"
          @reset="nextTrial()"
        />
        <ScaleControls
          v-else-if="scale"
          :key="scale.task"
          :state="scale"
          :choices="scaleChoices"
          :has-start="!!scaleStart"
          @task="switchScale"
          @act="scaleDesk.act"
          @remember="keepScale"
          @reset="nextTrial()"
        />
        <FlaskControls
          v-else-if="flask"
          :key="flaskRound"
          :flask="flask"
          :has-start="!!flaskStart"
          @task="switchFlask"
          @act="flaskDesk.act"
          @remember="keepFlask"
          @reset="nextTrial()"
        />
        <OverflowControls
          v-else-if="tank"
          :tank="tank"
          :has-start="!!tankStart"
          @task="switchTank"
          @edit="editTank"
          @remember="keepTank"
          @reset="nextTrial()"
        />
        <OpticalControls
          v-else-if="rail"
          :rail="rail"
          :has-start="!!railStart"
          @task="switchRail"
          @edit="editRail"
          @remember="keepRail"
          @replace="
            replaceLens();
            nextTrial();
            hint('已换镜片，下一组使用同一片。');
          "
          @reset="nextTrial()"
        />
        <SaltControls
          v-else-if="batch && tray"
          :batch="batch"
          :tray="tray"
          :start="sameStart"
          @act="act"
          @mark="mark"
          @move="moveStep"
          @remember="keepSample"
          @reset="nextTrial(true)"
        />
        <form
          v-else-if="estimate"
          class="meter-form"
          @submit.prevent="gradeReading"
        >
          <label v-for="dial in meterList" :key="dial.unit"
            >{{ dial.name }}
            <input
              type="number"
              :aria-label="`${dial.name}估读值`"
              :value="estimate[dial.unit]"
              :disabled="!!dial.unavailable"
              :placeholder="dial.unavailable ? '暂不可读' : '输入示数'"
              step="any"
              @input="recordReading(dial.unit, $event)"
            />
            {{ dial.unit }}
          </label>
          <button
            type="submit"
            :disabled="!canRead || estimate.checked"
            class="pc-action"
          >
            核对读数
          </button>
        </form>
        <WiringControls
          v-else-if="board"
          :board="board"
          :can-undo="!!wireHistory.length"
          :scene="lesson.scene"
          v-model:cutting="removing"
          v-model:show-current="showCurrent"
          v-model:highlight="highlight"
          @edit="wireEdit"
          @goal="openBoard"
          @remember="keepBoard"
          @slide="slide"
          @restore="resetBoard()"
          @undo="undo"
        />
        <PracticeControls
          v-else-if="attempt && task"
          :task="task"
          :tasks="tasks"
          :index="demoIndex"
          :attempt="attempt"
          :running="playing"
          @select="switchDemo($event, true)"
          @edit="adjust"
          @reset="nextTrial"
          @verify="check"
        />
        <MistakeControls
          v-else-if="example"
          :options="options"
          :index="demoIndex"
          :progress="progress"
          :playing="playing"
          :fixed="fixed"
          @select="switchDemo"
          @play="playDemo"
          @seek="seek"
          @redo="redo"
          @reset="nextTrial"
        />
        <CourseControls
          v-else-if="course"
          :topic="course"
          :lock="lock"
          @lock="switchPlot"
          v-model="inquiry"
          v-model:running="runningModel"
          @reset="resetCourse"
        />
        <InquiryTools
          v-else-if="plan"
          v-model="inquiry"
          v-model:running="runningModel"
        />
        <div class="shelf" v-else-if="!geometry">
          <div class="line equipment">
            <b>实验器材</b>
            <span>50 g / 个 · 每格 2 cm</span>
            <button v-if="rig.mounted" :disabled="empty" @click="clearWeights">
              取下钩码
            </button>
            <button @click="reset(true)">从空台开始</button>
            <button @click="reset()">示范摆法</button>
          </div>
          <div v-if="!rig.mounted" class="line setup">
            <span>① 支架已就位，将杠杆中央孔对准支点。</span>
            <button class="pc-action" @click="mount">装上杠杆</button>
          </div>
          <div v-else-if="!normal" class="line setup">
            <b>② 空杆调平</b>
            <button @click="trim(-1)" :disabled="rig.trim <= -3">
              ← 螺母向左
            </button>
            <button @click="trim(1)" :disabled="rig.trim >= 3">
              螺母向右 →
            </button>
            <span>{{ rig.trim ? '看上方指针' : '等待稳定…' }}</span>
          </div>
          <div v-else class="arms">
            <div v-for="side in sides" :key="side" class="arm">
              <b>{{ side === 'left' ? '左' : '右' }}侧</b>
              <button
                :disabled="rig[side].count === 0"
                :aria-label="side === 'left' ? '取下左侧钩码' : '取下右侧钩码'"
                @click="changeCount(side, -1)"
              >
                −
              </button>
              <strong>{{ rig[side].count }} 个</strong>
              <button
                :disabled="rig[side].count === 4"
                :aria-label="side === 'left' ? '挂上左侧钩码' : '挂上右侧钩码'"
                @click="changeCount(side, 1)"
              >
                ＋
              </button>
              <NumberControl
                :min="2"
                :max="marks * spacing"
                :step="spacing"
                :label="side === 'left' ? '左侧刻度' : '右侧刻度'"
                unit="cm"
                :value="rig[side].distance * spacing"
                :disabled="!rig[side].count"
                @change="place(side, $event)"
              />
            </div>
          </div>
        </div>
        <div v-else class="shelf">
          <div class="line cuts">
            <button class="hold" :aria-pressed="cutting" @click="slowCut">
              {{ cutting ? '暂停切割' : '慢放切割' }}
            </button>
            <button
              v-for="(label, key) in directionLabels"
              :key="key"
              :aria-pressed="model.direction === key"
              @click="direction(key)"
            >
              {{ label }}
            </button>
            <button
              :aria-pressed="model.open"
              @click="
                stopCut();
                model.sphere = false;
                model.open = !model.open;
                model.split = false;
              "
            >
              {{ model.open ? '合起来' : '分开看' }}
            </button>
            <button
              v-if="section.regular"
              :aria-pressed="model.split"
              @click="
                model.open = false;
                model.sphere = false;
                model.split = !model.split;
              "
            >
              六等分
            </button>
            <button @click="reset()">还原</button>
          </div>
          <div v-if="model.direction === 'oblique'" class="line cut">
            <label for="pc-slope">横向斜率</label>
            <input
              id="pc-slope"
              v-model.number="model.slope"
              type="range"
              min="-100"
              max="100"
            />
            <output>{{ (model.slope / 100).toFixed(2) }}</output>
          </div>
          <div class="line cut">
            <label for="pc-position">切面偏移</label>
            <input
              id="pc-position"
              type="range"
              min="-92"
              max="92"
              :value="model.position"
              @input="
                shiftCut(($event.target as HTMLInputElement).valueAsNumber)
              "
            />
            <NumberControl
              :min="-92"
              :max="92"
              label="偏移百分比"
              unit="%"
              :value="model.position"
              @change="shiftCut"
            />
            <span>棱长</span>
            <NumberControl
              :min="1"
              :max="6"
              :step="0.5"
              label="棱长"
              unit="cm"
              :value="model.length"
              @change="model.length = $event"
            />
            <button @click="shiftCut(0)">回中心</button>
          </div>
        </div>
      </section>
      <aside
        :class="{
          'measurement-side':
            (burette ||
              spring ||
              colorTest ||
              ray ||
              corrosion ||
              impact ||
              acoustics ||
              calorimeter ||
              drop ||
              kinetics ||
              tape ||
              cell) &&
            !comparing &&
            !wall,
        }"
      >
        <div class="tabs">
          <button :aria-pressed="!comparing" @click="comparing = false">
            师生互动
          </button>
          <button :aria-pressed="comparing" @click="comparing = true">
            实验记录 · {{ trials.length }}
          </button>
        </div>
        <template v-if="!comparing">
          <div class="line">
            <label for="pc-question">老师提问</label
            ><button class="text" @click="nextQuestion">
              换一道题 <Icon :icon="icons.next" />
            </button>
          </div>
          <textarea
            id="pc-question"
            rows="2"
            v-model="question"
            maxlength="130"
            placeholder="输入本次要讨论的问题…"
          ></textarea>
          <div class="line">
            <label for="pc-group">上台小组</label>
            <select
              aria-label="全班组数"
              v-model.number="groups"
              @change="
                pool = [];
                nextTrial();
              "
            >
              <option v-for="n in 12" :key="n" :value="n + 1">
                全班 {{ n + 1 }} 组
              </option>
            </select>
          </div>
          <div class="line choose">
            <input id="pc-group" maxlength="16" v-model="group" />
            <button @click="draw">随机点组</button
            ><button @click="nextGroup">下一组</button>
          </div>
          <div class="line">
            <label for="pc-prediction">先猜一猜</label>
            <button
              class="text wall-link"
              :aria-pressed="wall"
              @click="toggleWall"
            >
              {{ wall ? '返回实验台' : `猜想墙 · ${filled}/${groups}` }}
            </button>
          </div>
          <input
            id="pc-prediction"
            ref="predictionInput"
            :class="{ covered: wall && covered }"
            autocomplete="off"
            @keydown.enter="advance"
            v-model="prediction"
            maxlength="100"
            :placeholder="
              plan ? '记录学生的预测或主张' : '输入预测的结果或现象'
            "
          />
          <label for="pc-reason">实验观察与解释</label>
          <textarea
            id="pc-reason"
            ref="thoughtInput"
            :class="{ covered: wall && covered }"
            v-model="thought"
            rows="2"
            maxlength="240"
            placeholder="请学生输入，或由老师记录口头回答…"
          ></textarea>
          <div v-if="wall" class="result">
            <b>{{ cards[active]?.group }} · 轮流发言</b>
            <p v-if="covered">
              猜想和解释已遮盖。按回车继续收集，点「展示猜想」一起讨论。
            </p>
            <p v-else>
              每组的猜想和解释会按题保留。选好要验证的小组后回到实验台。
            </p>
          </div>
          <CellFeedback
            v-else-if="cell"
            ref="ecFeedback"
            :state="cell"
            :playing="ecRunning"
            :show="reveal"
            @check="ec.check"
            @editing="posted = ''"
          />
          <ImpactFeedback
            v-else-if="impact"
            ref="duoFeedback"
            :state="impact"
            :playing="duoRunning"
            :show="reveal"
            @check="duo.check"
            @editing="posted = ''"
          />
          <AcousticsFeedback
            v-else-if="acoustics"
            ref="soundDeskFeedback"
            :state="acoustics"
            :playing="soundDeskRunning"
            :show="reveal"
            @check="soundDesk.check"
            @editing="posted = ''"
          />
          <CalorimeterFeedback
            v-else-if="calorimeter"
            ref="heatDeskFeedback"
            :state="calorimeter"
            :playing="heatDeskRunning"
            :show="reveal"
            @check="heatDesk.check"
            @editing="posted = ''"
          />
          <DropFeedback
            v-else-if="drop"
            ref="dropDeskFeedback"
            :state="drop"
            :playing="dropDeskRunning"
            :show="reveal"
            @check="dropDesk.check"
            @editing="posted = ''"
          />
          <KineticsFeedback
            v-else-if="kinetics"
            ref="rateDeskFeedback"
            :state="kinetics"
            :playing="rateDeskRunning"
            :show="reveal"
            @check="rateDesk.check"
            @editing="posted = ''"
          />
          <TapeFeedback
            v-else-if="tape"
            ref="tickerFeedback"
            :state="tape"
            :playing="tickerRunning"
            :show="reveal"
            @check="ticker.check"
            @editing="posted = ''"
          />
          <RustFeedback
            v-else-if="corrosion"
            ref="rustFeedback"
            :state="corrosion"
            :playing="rustRunning"
            :show="reveal"
            @check="rust.check"
            @editing="posted = ''"
          />
          <RayFeedback
            v-else-if="ray"
            ref="rayFeedback"
            :state="ray"
            :show="reveal"
            @check="rays.check"
            @editing="posted = ''"
          />
          <ColorFeedback
            v-else-if="colorTest"
            ref="colorFeedback"
            :state="colorTest"
            :busy="!!flight"
            :show="reveal"
            @check="colors.check"
            @editing="posted = ''"
          />
          <SpringFeedback
            v-else-if="spring"
            ref="springFeedback"
            :state="spring"
            :busy="vibrating"
            :show="reveal"
            @check="springDesk.check"
            @editing="posted = ''"
          />
          <BuretteFeedback
            v-else-if="burette"
            ref="buretteFeedback"
            :state="burette"
            :busy="dispensing"
            :show="reveal"
            @check="titration.check"
            @editing="posted = ''"
            @purge="titration.act({ kind: 'purge' })"
          />
          <ProbeFeedback
            v-else-if="probe"
            ref="probeFeedback"
            :probe="probe"
            :running="probeRunning"
            :show="reveal"
            @check="probeDesk.check"
            @editing="posted = ''"
          />
          <CylinderFeedback
            v-else-if="cylinder"
            ref="cylinderFeedback"
            :state="cylinder"
            :moving="!!cylinderBench?.moving"
            :show="reveal"
            @check="scaleDesk.checkCylinder"
            @editing="posted = ''"
          />
          <ScaleFeedback
            v-else-if="scale"
            ref="scaleFeedback"
            :state="scale"
            :moving="!!scaleBench?.moving"
            :show="reveal"
            @check="scaleDesk.check"
            @pour="scaleDesk.act({ kind: 'pour', volume: $event })"
            @editing="posted = ''"
          />
          <FlaskFeedback
            v-else-if="flask"
            :key="flaskRound"
            ref="flaskFeedback"
            :flask="flask"
            :observing="observingFlask"
            :show="reveal"
            @check="flaskDesk.check"
            @editing="posted = ''"
          />
          <OverflowFeedback
            v-else-if="tank"
            ref="tankFeedback"
            :tank="tank"
            :closeup="inspecting"
            :show="reveal"
            @check="checkTank"
            @editing="posted = ''"
          />
          <OpticalFeedback
            v-else-if="rail"
            ref="railFeedback"
            :rail="rail"
            @check="measureRail"
            @editing="posted = ''"
          />
          <div
            v-else-if="batch && tray"
            class="result salt-result"
            aria-live="polite"
          >
            <div class="line">
              <b>{{ saltStatus(tray) }}</b>
              <button @click="reveal = !reveal">
                {{ reveal ? '收起分析' : '查看分析' }}
              </button>
            </div>
            <strong v-if="batch.answer !== undefined">{{
              checkAnswer(batch)
            }}</strong>
            <template v-if="reveal">
              <strong v-if="tray.done"
                >回收率 {{ tray.recovery }} · 干样纯度 {{ tray.purity }}</strong
              >
              <strong v-else-if="tray.water"
                >已溶 {{ grams(tray.dissolved) }} · 盐水
                {{ tray.concentration }}</strong
              >
              <p>{{ rateHint(batch, tray) || saltAnalysis(tray) }}</p>
            </template>
            <p v-else-if="tray.done">
              天平显示的是干样总质量。请算出其中食盐的质量，再核对。
            </p>
            <p v-else>
              观察颗粒和液面变化。可随时记录当前现象，再退回上一步改变条件。
            </p>
          </div>
          <div
            v-else-if="estimate"
            class="result dial-result"
            aria-live="polite"
          >
            <template v-if="estimate.checked">
              <b
                >半格内读数 {{ validMeters.filter((d) => d.valid).length }} /
                {{ validMeters.length }}</b
              >
              <p v-for="d in validMeters" :key="d.unit">
                {{ d.name }} · {{ d.comment }}
              </p>
            </template>
            <template v-else-if="validMeters.length">
              <b>先数小格，再看指针</b>
              <p>
                请填入可读仪表的示数，允许误差为半个最小分度。改填后可再次核对。
              </p>
            </template>
            <p v-else>
              当前没有可读仪表，请返回接线，检查两只表的连接、极性与量程。
            </p>
          </div>
          <div
            v-else-if="board && electrical"
            class="result wiring-result"
            aria-live="polite"
          >
            <div class="line">
              <b v-if="electrical.short || reveal">{{ electrical.status }}</b>
              <b v-else
                >{{ board.wires.length }} 根导线 ·
                {{ board.closed ? '合闸观察' : '开关断开' }}</b
              >
              <button @click="reveal = !reveal">
                {{ reveal ? '收起分析' : '核对接法' }}
              </button>
            </div>
            <template v-if="reveal || electrical.short">
              <p>{{ electrical.tip }}</p>
              <strong v-if="!masked && electrical.pass">
                <template v-if="lesson.scene === 'joule'"
                  >甲灯 10 秒放热
                  {{ shown(electrical.power * 10, 'J') }}</template
                >
                <template v-else
                  >甲灯 {{ shown(electrical.first * 10, 'V') }} ·
                  {{ shown(electrical.power, 'W') }}</template
                >
              </strong>
            </template>
            <p v-else>
              接线会自动打开开关。可在「布置电路」中清空、设置故障或为各组设定起点。
            </p>
          </div>
          <div
            v-else-if="attempt && verdict && task"
            class="result practice-result"
            aria-live="polite"
          >
            <div class="line">
              <b v-if="attempt.checked">{{
                verdict.pass ? '操作通过' : '还需调整'
              }}</b>
              <b v-else>观察现象，动手调整</b>
              <button @click="reveal = !reveal">
                {{ reveal ? '收起提示' : '查看提示' }}
              </button>
            </div>
            <template v-if="attempt.checked">
              <strong>{{ verdict.observation }}</strong>
              <p>{{ verdict.reason }}</p>
            </template>
            <p v-else-if="task.kind === 'filter'">
              每次用新接收杯收集，点「换杯过滤」观察颗粒去向。
            </p>
            <p v-else-if="task.kind === 'titration'">
              新样从 19.50 mL 读数差开始。滴过量后需要复测。
            </p>
            <p v-else-if="task.kind === 'meter'">
              改变接法时模型自动断开，检查完再点「闭合」。仅限虚拟演示。
            </p>
            <p v-else>
              先说说你的猜想，调整下方条件后点「核对操作」。未通过的尝试也可以记录。
            </p>
            <p v-if="reveal">{{ verdict.fix }}</p>
          </div>
          <PlotEntry
            v-else-if="lock && course"
            :key="turn"
            :topic="course"
            :state="inquiry"
            :lock="lock"
            v-model="submission"
            v-model:source="source"
            @leave="switchPlot()"
          />
          <div v-else class="result">
            <div class="line">
              <button
                v-if="course && !course.evidence && !example"
                class="plot-toggle"
                @click="switchPlot('second')"
              >
                分组作图
              </button>
              <b v-else>{{ reveal ? '课堂核对' : '先观察，再揭晓' }}</b><button
                @click="reveal = !reveal"
              >
                {{ reveal ? '隐藏结果' : '揭晓结果' }}
              </button>
            </div>
            <template v-if="example">
              <template v-if="reveal">
                <strong>{{ fixed ? '已改正' : example.observed }}</strong>
                <p>{{ example.why }}</p>
                <p>改正 · {{ example.fix }}</p>
              </template>
              <p v-else-if="complete">两边哪里不同？请指出证据，再解释原因。</p>
              <p v-else>先输入猜想，再点「演示错误」。拖动进度条可逐步观察。</p>
            </template>
            <template v-else-if="reveal">
              <template v-if="course">
                <strong v-if="course.evidence"
                  >{{ data[2] }} · {{ data[3] }}</strong
                >
                <strong v-else>{{ course.output }} · {{ data[2] }}</strong>
                <p>{{ course.principle }}</p>
              </template>
              <template v-else-if="plan">
                <strong>{{ data[2] }} · {{ data[3] }}</strong>
                <p>{{ data[0] }} · {{ data[1] }}</p>
              </template>
              <template v-else-if="canSave">
                <strong>{{
                  geometry ? describeModel(model).label : formula
                }}</strong>
                <p v-if="geometry">{{ data[1] }} · {{ data[3] }}</p>
                <p v-else>
                  {{ data[0] }} {{ measure.level ? '=' : '≠' }} {{ data[1] }}
                </p>
                <p>{{ geometry ? formula : `按水平位置比较 · ${data[3]}` }}</p>
              </template>
              <p v-else-if="held">松手后才能读取结果。</p>
              <p v-else>装杆并调平，在两侧挂钩码，等指针停稳。</p>
            </template>
            <p v-else-if="course?.evidence && inspecting">
              {{ course.evidence.clues[inquiry.value] }}
            </p>
            <p v-else-if="plan">{{ plan.task }}</p>
            <p v-else>
              {{
                geometry
                  ? '转动正方体，数出截面经过几个面。'
                  : '先读挂点刻度，再比较两边钩码的重量。'
              }}
            </p>
          </div>
          <small v-if="posted" role="status"
            >{{ posted }} ·
            <button @click="comparing = true">去点评</button></small
          >
          <button v-if="wall" class="pc-action save" @click="toggleWall">
            带入实验台，动手验证
          </button>
          <button
            v-else
            class="pc-action save"
            :disabled="!canSave || saving"
            @click="save"
          >
            记录本次实验
          </button>
          <small v-if="cell && !posted">{{
            cell.task < 2
              ? '换组合重新观察 · 轮次为模拟进度'
              : '按整段记时 · 换接仅影响后续时段'
          }}</small>
          <small v-else-if="impact && !posted"
            >初速度单位 m/s · 更改配重或初速将重新发车</small
          >
          <small v-else-if="acoustics && !posted"
            >动画慢放 · 试听按真实间隔和频率播放</small
          >
          <small v-else-if="calorimeter && !posted"
            >可随时开盖、取出探头 · 点曲线选读数</small
          >
          <small v-else-if="drop && !posted"
            >每帧 0.05 s · 触地定格在碰撞前一瞬</small
          >
          <small v-else-if="kinetics && !posted"
            >换条件重新计时 · 改接头仅重做后续过程</small
          >
          <small v-else-if="tape && !posted"
            >改变拉力、配重、阻力或漏印将重新打点</small
          >
          <small v-else-if="corrosion && !posted">{{
            corrosion.task === 1
              ? '初体积或样品改变会重新计时 · 恒压模拟'
              : '记录逐日变化 · 时间为课堂模拟'
          }}</small>
          <small v-else-if="ray && !posted">{{
            ray.covered
              ? '核对或显示光路后可以记录'
              : '记录当前光路和本组测角表'
          }}</small>
          <small v-else-if="colorTest && !posted"
            >记录当前杯和全部已测样品 · 色阶仅供估读</small
          >
          <small v-else-if="spring && !posted"
            >调零或换器材前请先记录，保留原测点</small
          >
          <small v-else-if="burette && !posted"
            >模拟滴加 · 可记录未混匀和过量状态</small
          >
          <small v-else-if="probe && !posted"
            >模拟时间 · 室温 20 ℃ · 可记录错误操作</small
          >
          <small v-else-if="cylinder && !posted"
            >分度值 1 mL · 视差放大模拟 ±1 mL</small
          >
          <small v-else-if="scale && !posted"
            >游码 0～5 g · 分度值 0.2 g · 允许记录误操作</small
          >
          <small v-else-if="flask && observingFlask && !posted"
            >先观察液面，再核对模拟读数</small
          >
          <small v-else-if="flask && !posted"
            >模拟视差 ±0.50 mL · 每滴 0.05 mL</small
          >
          <small v-else-if="tank && !posted"
            >方柱高 10 cm · 底面积 10 cm² · g 取 10 N/kg</small
          >
          <small v-else-if="rail && !posted"
            >薄透镜近轴模型 · 导轨每步 0.5 cm</small
          >
          <small v-else-if="batch && !posted"
            >约 20 ℃ · 每 100 g 水可溶 36 g 食盐</small
          >
          <small v-else-if="board && !posted"
            >仅限模拟 · 理想仪表与恒阻灯泡</small
          >
          <small v-else-if="example && !posted"
            >独立示例 · 返回后保留原实验参数</small
          >
          <small v-else-if="plan && !posted">{{ lesson.book }}</small>
          <small v-else-if="!geometry && !posted"
            >模拟取 g = 10 N/kg · 每个钩码重 0.5 N</small
          >
        </template>
        <template v-else>
          <div class="line">
            <button
              :disabled="!trials.length"
              :aria-pressed="showTable"
              @click="showTable = !showTable"
            >
              {{ showTable ? '收起对照' : '全班对照' }}
            </button>
            <button
              class="text"
              :disabled="!trials.length"
              @click="saveTable(trials, lesson.title, geometry)"
            >
              导出表格 ↓
            </button>
            <button
              class="text"
              :disabled="(!trials.length && !drafts.length) || saving"
              @click="exportReport"
            >
              本课报告 ↓
            </button>
          </div>
          <div
            v-if="trials.length >= 2 || plotSeries.length"
            class="compare-actions"
          >
            <button
              v-if="plotSeries.length"
              class="pc-action"
              :aria-pressed="showGraph"
              @click="toggleGraph"
            >
              {{ showGraph ? '收起数据图' : '分组数据图' }}
            </button>
            <button
              v-if="trials.length >= 2"
              class="pc-action"
              @click="paired = true"
            >
              双组同屏
            </button>
          </div>
          <div v-if="hideModels" class="log">
            <h3>{{ selected?.group }} · 说说你的依据</h3>
            <p>{{ selected?.question }}</p>
            <p>哪些条件保持不变？选两次实验，比较横坐标和小组数值的变化。</p>
            <p>如果再做一次，你们会选哪个取值？为什么？</p>
            <button class="pc-action" @click="hideModels = false">
              揭晓模型与差值
            </button>
          </div>
          <div v-else class="log">
            <p v-if="!trials.length">
              <template v-if="drafts.length"
                >已保存
                {{ drafts.length }} 份发言，可直接导出本课报告。</template
              >
              <template v-else
                >还没有数据。上台完成一次实验后，点击「记录本次实验」。</template
              >
            </p>
            <button
              v-for="(row, i) in summary"
              :key="i"
              :aria-pressed="i === chosen"
              @click="replay(i)"
            >
              <b>{{ i + 1 }} · {{ trials[i]?.group }}</b
              ><strong>{{ row[2] }}</strong>
              <span>{{ row[0] }} · {{ row[1] }}</span>
              <span>{{ row[3] }} · 点击复现</span>
            </button>
          </div>
          <template v-if="selected && !hideModels">
            <p>猜想 · {{ selected.prediction || '未填写' }}</p>
            <p>观察 · {{ selected.thought || '未填写' }}</p>
            <label for="comment">老师点评</label>
            <textarea
              v-model="selected.note"
              id="comment"
              rows="2"
              maxlength="240"
              placeholder="记录点评或下一步问题，自动保存"
            ></textarea>
          </template>
          <p v-if="deleting">
            将清空本课全部小组的猜想、组名和实验记录，请先导出。
          </p>
          <div class="line">
            <button
              v-if="!deleting"
              :disabled="!trials.length && !drafts.length"
              @click="deleting = true"
            >
              清空记录
            </button>
            <template v-else
              ><button @click="deleting = false">取消</button
              ><button @click="clearTrials">确认清空</button></template
            >
            <button v-if="!deleting" class="pc-action" @click="nextGroup">
              下一组上台
            </button>
          </div>
        </template>
        <small v-if="warning || volatile" role="alert">{{
          warning || '当前无法暂存，请在离开前导出。'
        }}</small>
      </aside>
    </div>
  </div>
</template>
<style scoped>
.watch-face {
  position: absolute;
  right: 6%;
  bottom: 20%;
  padding: 10px 15px;
  font-size: 1.35em;
  font-weight: 700;
  color: var(--gold);
  pointer-events: none;
  background: var(--ink);
  border-radius: var(--small);
}

.quiz {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: grid;
  gap: 24px;
  align-content: center;
  justify-items: center;
  padding: 28px;
  background: rgb(255 254 249/95%);
}

.quiz .line {
  flex-wrap: wrap;
  justify-content: center;
}

.quiz h2 {
  font-size: 1.45em;
  text-align: center;
}

.podium {
  --ink: rgb(22 52 50);
  --muted: rgb(92 105 100);
  --accent: rgb(5 107 96);
  --mint: rgb(218 242 233);
  --ivory: rgb(255 254 249);
  --line: rgb(30 67 52/17%);
  --small: 9px;
  --round: 18px;
  --gold: rgb(255 203 105);

  box-sizing: border-box;
  width: 100%;
  min-width: 960px;
  height: 100dvh;
  min-height: 600px;
  padding: 0 clamp(12px, 2.4vw, 54px) 18px;
  overflow: auto;
  font-size: clamp(15px, 1.12vw, 21px);
  font-variant-numeric: tabular-nums;
  line-height: 1.45;
  color: var(--ink);
  background: linear-gradient(135deg, rgb(248 246 237), rgb(237 235 218));
}

.pc-head,
.pc-layout {
  max-width: 2048px;
  margin: auto;
}

.meter-form,
.meter-form label {
  display: flex;
  gap: 8px;
  align-items: center;
  font-weight: 700;
  white-space: nowrap;
}

.meter-form {
  gap: clamp(12px, 2vw, 36px);
  padding: 16px;
}

.meter-form label {
  flex: 1;
  min-width: 0;
}

.meter-form input {
  width: 100%;
  min-width: 0;
  padding: 9px 6px;
  font: inherit;
  color: var(--accent);
  text-align: center;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.pc-head,
.line,
.timer,
.tools,
.ribbon,
.question,
.arm,
.tabs,
small,
.choose,
.cut {
  display: flex;
  gap: 10px;
  align-items: center;
}

.pc-head {
  gap: 15px;
  height: clamp(66px, 8.2vh, 88px);
}

.capture-tip {
  position: fixed;
  top: 14%;
  left: 50%;
  z-index: 15;
  padding: 0.7em 1em;
  color: var(--ivory);
  pointer-events: none;
  background: var(--ink);
  border-radius: var(--small);
  transform: translateX(-50%);
}

.review-count {
  display: grid;
  place-items: center;
  width: 1.35em;
  height: 1.35em;
  font-size: 0.88em;
  color: var(--ivory);
  background: var(--accent);
  border-radius: 50%;
}

@media (max-width: 1300px) {
  .pc-head .capture-trigger svg {
    display: none;
  }
}

@media (max-width: 1160px) {
  .pc-head .capture-trigger svg {
    display: block;
  }

  .pc-head .capture-trigger span {
    display: none;
  }
}

.pc-head small,
.ribbon,
.question b {
  padding: 5px 11px;
  font-size: 0.88em;
  font-weight: 700;
  color: var(--accent);
  white-space: nowrap;
  background: var(--mint);
  border-radius: var(--small);
}

.pc-head h1 {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font:
    700 clamp(20px, 1.7vw, 32px) STZhongsong,
    SimSun,
    serif;
  white-space: nowrap;
}

.timer {
  padding: 4px 10px;
  margin-left: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.timer b {
  min-width: 2.45em;
  font-size: 1.15em;
}

.timer button,
.timer select {
  padding: 4px;
  color: var(--accent);
  border: none;
}

.timer.over {
  color: rgb(166 49 22);
  background: var(--gold);
}

.podium button,
.podium select {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  padding: 8px 12px;
  font: inherit;
  font-size: 0.95em;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.podium button:disabled {
  cursor: default;
  opacity: 0.48;
}

.podium button:hover:enabled,
.podium button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.podium button.pc-action {
  padding: 10px 16px;
  color: white;
  background: var(--accent);
  border-color: var(--accent);
}

.podium button.pc-action:hover {
  color: white;
  background: rgb(3 79 72);
}

.podium .pc-back,
.podium .timer button,
.podium .timer select,
.podium .text,
.podium small button {
  padding: 4px;
  background: none;
  border: none;
}

.podium .text,
.podium small button {
  color: var(--accent);
}

.pc-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(350px, 28.5%, 510px);
  gap: clamp(12px, 1.35vw, 28px);
  height: calc(100% - clamp(66px, 8.2vh, 88px));
}

.desk,
aside {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
  box-shadow: 0 6px 22px rgb(54 50 28/6%);
}

.apparatus {
  position: relative;
  flex: 1;
  min-height: 315px;
  background: rgb(229 220 203) url('/models/desk.png') center/100% 100%
    no-repeat;
  isolation: isolate;
}

.tools,
.ribbon,
.help,
.toast {
  position: absolute;
  top: 16px;
  background: rgb(255 254 249/95%);
  border: 1px solid var(--line);
  border-radius: 24px;
  box-shadow: 0 4px 12px rgb(38 47 33/9%);
}

.ribbon {
  left: 16px;
  padding: 9px 14px;
  pointer-events: none;
}

.ribbon i {
  width: 10px;
  height: 10px;
  background: rgb(218 106 13);
  border-radius: 50%;
}

.ribbon.balanced i {
  background: var(--accent);
}

.recap {
  display: grid;
  gap: 12px;
  padding: 20px;
  margin-top: 22px;
  font-size: 1.12em;
  overflow-wrap: anywhere;
  background: var(--mint);
  border-radius: var(--small);
}

.recap p {
  color: var(--ink);
}

.tools {
  right: 16px;
  gap: 2px;
  padding: 4px;
}

.tools button {
  padding: 6px 10px;
  background: none;
  border: none;
  border-radius: 18px;
}

.tools .fault-toggle {
  font-weight: 700;
  color: rgb(153 57 21);
  background: rgb(255 235 215);
}

.tools .practice-toggle {
  color: var(--accent);
  background: var(--mint);
}

.tools .wiring-toggle {
  color: var(--ivory);
  background: var(--accent);
}

@media (max-width: 1150px) {
  .tools button {
    padding-inline: 6px;
    font-size: 13px;
  }

  .tools button svg {
    display: none;
  }
}

.tools .fault-toggle[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

.tools svg {
  width: 1.2em;
  height: 1.2em;
}

.help,
.toast {
  top: auto;
  bottom: 12px;
  left: 50%;
  padding: 5px 14px;
  font-size: 0.9em;
  white-space: nowrap;
  pointer-events: none;
  transform: translateX(-50%);
}

.toast {
  bottom: 60px;
  font-weight: 700;
  background: var(--gold);
}

.question {
  min-height: 69px;
  padding: 13px 20px;
  color: var(--ivory);
  background: rgb(17 55 52);
}

.question b {
  font-size: 0.9em;
  color: var(--ink);
  background: var(--gold);
}

.question span {
  max-height: 4.4em;
  overflow: auto;
  font-size: 1.13em;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.shelf {
  display: grid;
  gap: 13px;
  padding: 15px 20px;
}

.equipment span {
  margin-right: auto;
  font-size: 0.93em;
  color: var(--muted);
}

.setup,
.arms,
.arm {
  display: flex;
  align-items: center;
  justify-content: space-around;
}

.arms {
  gap: 10px;
}

.arm {
  flex: 1;
  padding: 8px;
  white-space: nowrap;
  background: rgb(240 246 239);
  border-radius: var(--small);
}

.arm:last-child {
  background: rgb(252 242 223);
}

.arm button {
  width: 36px;
  height: 35px;
  padding: 0;
  font-size: 1.25em;
}

.arm strong {
  min-width: 2.2em;
  text-align: center;
}

.cut input {
  flex: 1;
  min-width: 0;
  accent-color: var(--accent);
}

.cuts button {
  flex: 1;
}

aside {
  gap: clamp(8px, 1.3vh, 18px);
  padding: clamp(14px, 1.3vw, 24px);
  overflow: auto;
}

aside > * {
  flex-shrink: 0;
}

aside.measurement-side {
  gap: clamp(4px, 4vh - 27px, 10px);
  padding: 10px 13px;
  font-size: min(1em, max(15px, 1.88vh));
}

aside.measurement-side > input,
aside.measurement-side > textarea {
  padding: 4px 9px;
  line-height: 1.3;
}

.tabs {
  gap: 2px;
  padding: 4px;
  background: rgb(239 240 231);
  border-radius: 12px;
}

.tabs button {
  flex: 1;
  background: none;
  border: none;
}

.tabs button[aria-pressed='true'] {
  background: white;
  box-shadow: 0 2px 6px rgb(22 52 50/10%);
}

.line {
  justify-content: space-between;
}

aside label {
  font-weight: 700;
}

aside select {
  padding: 4px;
  font-size: 0.9em;
  color: var(--muted);
  border: none;
}

aside input,
aside textarea {
  box-sizing: border-box;
  display: block;
  width: 100%;
  min-width: 0;
  padding: 10px 12px;
  font: inherit;
  color: var(--ink);
  resize: vertical;
  background: white;
  border: 1px solid rgb(51 93 83/31%);
  border-radius: var(--small);
}

aside input:focus,
aside textarea:focus {
  outline: 3px solid var(--mint);
  border-color: var(--accent);
}

.covered {
  -webkit-text-security: disc;
}

.podium button.wall-link {
  padding: 2px 9px;
  background: var(--mint);
}

.choose {
  gap: 7px;
}

.choose input {
  flex: 1;
  font-weight: 700;
  color: var(--accent);
}

.result {
  padding: 14px 16px;
  margin-top: auto;
  color: white;
  background: linear-gradient(108deg, rgb(22 60 55), rgb(38 85 76));
  border-radius: 12px;
}

.result button {
  padding: 5px 10px;
  font-size: 0.94em;
  color: var(--ink);
  background: var(--gold);
  border: none;
}

.result strong {
  display: block;
  margin-top: 8px;
  color: var(--gold);
}

.result p {
  margin: 6px 0 0;
  font-size: 0.94em;
}

.result .plot-toggle {
  color: var(--ink);
  background: var(--mint);
}

.compare-actions {
  display: flex;
  gap: 8px;
}

.compare-actions button {
  flex: 1;
}

aside small {
  justify-content: center;
  font-size: 0.83em;
  color: var(--muted);
}

.podium .save {
  width: 100%;
  font-size: 1.08em;
}

.log {
  display: grid;
  gap: 9px;
  max-height: 42vh;
  padding: 2px;
  overflow: auto;
}

.class-graph ~ aside .log {
  flex-shrink: 1;
  min-height: 106px;
}

.log button {
  display: grid;
  grid-template-columns: 1fr auto;
  text-align: left;
  overflow-wrap: anywhere;
  white-space: normal;
}

.log strong {
  color: var(--accent);
}

.log span {
  grid-column: 1/-1;
  font-size: 0.95em;
}

aside p {
  margin: 0;
  overflow-wrap: anywhere;
}

.podium .hold {
  color: var(--accent);
  background: var(--mint);
}

.podium .hold[aria-pressed='true'] {
  color: var(--ink);
  background: var(--gold);
}

.class-data {
  gap: 14px;
  padding: clamp(14px, 1.6vw, 30px);
}

.class-data h2,
.class-data p {
  margin: 0;
}

.class-data p {
  color: var(--muted);
}

.scroll-table {
  overflow: auto;
}

.class-data table {
  width: 100%;
  font-size: 1.07em;
  text-align: center;
  border-spacing: 0;
}

.class-data th {
  position: sticky;
  top: 0;
  color: white;
  background: var(--accent);
}

.class-data td,
.class-data th {
  padding: 14px 6px;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--line);
}

.class-data td button {
  margin: auto;
  color: var(--accent);
  overflow-wrap: anywhere;
  white-space: normal;
}

.class-data .chosen {
  background: var(--mint);
}

.class-data td:nth-child(4) {
  font-weight: 700;
}

@media (max-height: 820px), (max-width: 1200px) {
  .measurement-side .line > button,
  .measurement-side .line > select,
  .podium .measurement-side .save {
    padding-block: 5px;
  }

  .podium {
    padding: 0 12px 12px;
    font-size: 15px;
  }

  .pc-layout {
    grid-template-columns: minmax(0, 1fr) 342px;
    gap: 12px;
  }

  aside {
    gap: 7px;
    padding: 13px;
  }

  .pc-head {
    gap: 9px;
  }

  .result {
    padding: 10px 12px;
  }

  aside textarea,
  aside input {
    padding: 7px 9px;
  }

  .shelf {
    gap: 9px;
    padding: 11px 14px;
  }

  .question {
    min-height: 60px;
    padding: 11px 14px;
  }

  .equipment {
    gap: 5px;
  }

  .arm {
    gap: 5px;
    padding: 6px;
  }

  .arm button {
    width: 30px;
    height: 32px;
  }

  .podium button {
    padding: 6px 9px;
  }
}

@media (max-width: 1080px) {
  .pc-head small,
  .equipment b {
    display: none;
  }

  .pc-layout {
    grid-template-columns: minmax(0, 1fr) 318px;
  }

  .shelf {
    padding: 9px;
  }

  .pc-head .timer {
    gap: 5px;
    padding-inline: 4px;
  }

  .pc-head {
    gap: 6px;
  }

  .pc-head h1 {
    font-size: 18px;
  }

  .pc-head button,
  .pc-head button.pc-action {
    padding-inline: 6px;
  }
}

@media (max-height: 775px) {
  aside {
    gap: 5px;
    padding: 10px 13px;
  }

  aside textarea,
  aside input {
    padding: 6px 9px;
  }

  .result strong,
  .result p {
    margin-top: 3px;
  }

  .podium .save {
    padding: 7px;
  }
}

@media (max-height: 690px) {
  .pc-head {
    height: 54px;
  }

  .pc-layout {
    height: calc(100% - 54px);
  }

  .podium {
    padding-bottom: 6px;
    line-height: 1.32;
  }

  .podium button,
  .podium button.pc-action,
  .podium select {
    padding: 5px 8px;
  }

  aside {
    gap: 4px;
    padding: 7px 10px;
  }

  aside.measurement-side {
    gap: 2px;
    padding: 5px 10px;
  }

  aside.measurement-side > input,
  aside.measurement-side > textarea {
    padding-block: 3px;
  }

  aside textarea,
  aside input {
    padding: 4px 8px;
  }

  .result {
    padding: 7px 11px;
  }

  .question {
    min-height: 48px;
    padding: 7px 14px;
  }

  .shelf {
    gap: 6px;
    padding: 7px 10px;
  }

  .apparatus {
    min-height: 260px;
  }

  .tools,
  .ribbon {
    top: 9px;
  }
}
</style>
