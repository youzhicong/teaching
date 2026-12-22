import { readTopic, topics, toPlan } from '../course/catalog';
import { choices } from '../course/topic';
import { activities, period } from '../lessons';

interface Plan {
  label: string;
  hint: string;
  task: string;
  prompts: string[];
  columns: [string, string, string, string];
}
export const plans: Record<string, Plan> = {
  ...Object.fromEntries(Object.values(topics).map((t) => [t.scene, toPlan(t)])),
  water: {
    label: '球棍模型',
    hint: '点击虚线球位装入氢原子，拖动空白处旋转观察',
    task: '先拼出水分子，再比较正面和侧面看到的夹角。',
    prompts: [
      '一个氧原子周围需要几个氢原子？它们在一条直线上吗？',
      '从侧面看起来重合的两个球，真的在同一位置吗？',
      '把球拉开观察，键的方向改变了吗？',
    ],
    columns: ['中心原子', '已装氢原子', '模型状态', '空间构型'],
  },
  methane: {
    label: '空间构型',
    hint: '点击球位装配，拖动旋转 · 调整辅助线辨认棱与键',
    task: '试着从不同方向寻找四个氢原子的位置。',
    prompts: [
      '四个氢原子都在同一平面上吗？怎样验证？',
      '哪些线段表示化学键，哪些是几何辅助线？',
      '任取两个氢原子，它们与碳原子连线的夹角相同吗？',
    ],
    columns: ['中心原子', '已装氢原子', '模型状态', '空间构型'],
  },
  pendulum: {
    label: '单摆计时',
    hint: '拖动摆球设定初角，松手释放 · 计满 5 次全振动自动停止',
    task: '一次只改变摆长或质量，比较 5 次全振动的用时。',
    prompts: [
      '摆长从 0.25 m 增加到 1 m，五次全振动的用时变为几倍？',
      '保持摆长不变，只增加质量，周期会改变吗？',
      '同一摆长下，小角度改变对这个近似模型的周期有影响吗？',
    ],
    columns: ['摆长与质量', '初角', '总用时', '平均周期'],
  },
  cone: {
    label: '等底等高',
    hint: '点击圆锥杯倒水 · 改变尺寸后重新开始',
    task: '用装满的圆锥杯量取水，观察圆柱水位的变化。',
    prompts: [
      '几杯水刚好装满等底等高的圆柱？',
      '固定半径，高变成两倍，每杯的体积怎样变化？',
      '高度不变，底面半径加倍，体积会增加到几倍？',
    ],
    columns: ['半径与高', '倒入杯数', '水的体积', '占圆柱比例'],
  },
  square: {
    label: '面积拼图',
    hint: '点击图中两种拼法切换对照 · 两边的四块三角形全等',
    task: '比较两个大正方形中没有被三角形覆盖的面积。',
    prompts: [
      '同样的四个直角三角形，为什么能证明勾股定理？',
      '直角边分别为 3 和 4，斜边是多少？',
      '改变一条直角边后，两个留白面积还相等吗？',
    ],
    columns: ['两直角边', '拼法', '剩余面积', '斜边长度'],
  },
  dna: {
    label: '互补配对',
    hint: '点击螺旋上的横档选择位置，再为缺口选择互补碱基',
    task: '看清左边的字母，为右边选择一个配对字母。',
    prompts: [
      '哪一个碱基能和当前选中的碱基配对？',
      '改变显示的碱基对数量，两条链共有几个碱基？',
      '配对位置改变时，配对规则会改变吗？',
    ],
    columns: ['模型长度', '选中位置', '尝试配对', '核对'],
  },
  cell: {
    label: '植物细胞示意',
    hint: '点击图中编号定位结构，再在下方选择名称',
    task: '根据结构的位置、轮廓和颜色判断它的名称。',
    prompts: [
      '细胞液储存在哪一结构中？请在图中找出来。',
      '在细胞最外侧可以看到哪一层结构？',
      '哪里能找到叶绿体？试着和细胞核对比。',
    ],
    columns: ['分离程度', '选中编号', '学生辨认', '结构名称'],
  },
  peach: {
    label: '移步换景',
    hint: '沿下方路线切换场景，选出与画面对应的原句',
    task: '想一想视野从狭窄到开阔是怎样变化的。',
    prompts: [
      '哪一句最能描写眼前的画面？找出原文中的依据。',
      '山口的狭窄对后面描写村落有什么作用？',
      '如果先写村落再写桃林，阅读感受有何不同？',
    ],
    columns: ['行踪', '选句', '原文对照', '对应关系'],
  },
  cliff: {
    label: '江上观景',
    hint: '切换江面、山月与远天，为画面选配原文',
    task: '结合水面、山影和月光，说明视线的变化。',
    prompts: [
      '哪一句最适合眼前的江景？请说明理由。',
      '由江面转到明月，作者的视线如何移动？',
      '“水光接天”给人怎样的空间感？',
    ],
    columns: ['视角', '选句', '原文对照', '对应关系'],
  },
  bridge: {
    label: '桥梁结构示意',
    hint: '拖动水位线，切换敞肩与实肩对比过水空间',
    task: '模型水位是相对示意值，观察哪些小拱接触到了水面。',
    prompts: [
      '水位升高时，主拱之外还有哪些位置可以过水？',
      '如果封住小拱，同一水位下会有什么差异？',
      '为什么在桥肩上开孔还能减轻桥身自重？',
    ],
    columns: ['相对水位', '桥肩', '接水小拱', '过水位置'],
  },
  print: {
    label: '活字工序示意',
    hint: '输入六个字 · 拣字时点两块字模交换位置，再排版印刷',
    task: '比较印版和揭下的纸面，特别留意字形的方向。',
    prompts: [
      '为什么字模要刻成反字？请实际印一次。',
      '如果只改一个字，哪些字模还能继续用？',
      '揭纸后文字顺序与印版有什么关系？',
    ],
    columns: ['排印内容', '工序', '观察', '纸面文字'],
  },
  green: {
    label: '分类投放',
    hint: '先选择物品，再点画面里的投放桶 · 分类以当地要求为准',
    task: '请说明你选择这个投放桶的理由。',
    prompts: [
      '眼前这件物品应该投进哪个桶？为什么？',
      '干净纸箱和用过的纸巾都含有纸，分类一定相同吗？',
      '除了分类投放，还能怎样减少日常垃圾？',
    ],
    columns: ['物品', '小组选择', '参考分类', '核对'],
  },
  council: {
    label: '社区议事会',
    hint: '切换方案听取意见 · 老师按举手人数录入各方案票数',
    task: '请从不同居民的角度说出方案的优点和顾虑。',
    prompts: [
      '怎样安排这块场地，才能兼顾不同居民的需求？',
      '票数较少的方案还有哪些意见值得保留？',
      '活动时间和场地布局可以怎样共同调整？',
    ],
    columns: ['讨论方案', '长椅 / 活动 / 共享', '总票数', '投票结果'],
  },
};

export interface Inquiry {
  scene: string;
  value: number;
  second: number;
  pick: number;
  answer: number;
  text: string;
  votes: number[];
  yaw: number;
  pitch: number;
  elapsed: number;
  angle: number;
}
export function initialInquiry(scene: string): Inquiry {
  const activity = activities[scene];
  let second = topics[scene]?.y[4] ?? 0;
  if (scene === 'square') {
    second = 4;
  }
  if (scene === 'cone') {
    second = 2;
  }
  if (scene === 'pendulum') {
    second = 100;
  }
  if (['methane', 'water'].includes(scene)) {
    second = 1;
  }
  return {
    scene,
    value: activity?.initial ?? 0,
    second,
    pick: 0,
    answer: -1,
    text: '明月照山河美',
    votes: [0, 0, 0],
    yaw: scene === 'methane' ? 0.37 : 0,
    pitch: scene === 'methane' ? 0.26 : 0,
    elapsed: 0,
    angle: 10,
  };
}
export const bins = ['可回收物', '厨余垃圾', '有害垃圾', '其他垃圾'];
export const structures = ['液泡', '细胞核', '叶绿体', '细胞壁', '细胞膜'];
export const bases = ['A', 'T', 'G', 'C'];
export const baseAt = (i: number) => [2, 0, 1, 3, 0, 1][i % 6] ?? 0;
export const matchingBase = (i: number) => baseAt(i) ^ 1;
export const atomCount = (n: number) => n.toString(2).split('1').length - 1;
export function choicesFor(s: Inquiry) {
  const t = topics[s.scene];
  if (t) {
    return choices(t);
  }
  if (s.scene === 'green') {
    return bins;
  }
  if (s.scene === 'cell') {
    return structures;
  }
  if (s.scene === 'dna') {
    return bases;
  }
  if (['cliff', 'peach'].includes(s.scene)) {
    return [2, 0, 1].map((i) => activities[s.scene]?.result(i) ?? '');
  }
  return [];
}
export function setValue(s: Inquiry, value: number) {
  if (value === s.value) {
    return;
  }
  s.value = value;
  if (topics[s.scene]) {
    s.answer = -1;
  }
  if (s.scene === 'dna') {
    s.pick = Math.min(s.pick, value - 1);
  }
  if (s.scene === 'cone') {
    s.pick = 0;
  }
  if (s.scene === 'pendulum') {
    s.elapsed = 0;
  }
  if (['cliff', 'dna', 'green', 'peach', 'print'].includes(s.scene)) {
    s.answer = -1;
  }
}
export function voteResult(votes: number[]) {
  const total = votes.reduce((a, b) => a + b, 0);
  const max = Math.max(...votes);
  let result = '待表决';
  if (total) {
    result =
      votes.filter((v) => v === max).length > 1
        ? '最高票并列'
        : (activities.council?.value(votes.indexOf(max)) ?? '') + '领先';
  }
  return { total, result };
}
export function inquiryData(s: Inquiry): [string, string, string, string] {
  const { value: v, second: b, pick, answer, scene } = s;
  const t = topics[scene];
  if (t) {
    return readTopic(t, v, b, answer);
  }
  const a = activities[scene];
  if (!a) {
    throw new Error('尚未配置课例');
  }
  const value = a.value(v);
  const chosen = choicesFor(s)[answer] ?? '待选择';
  const judge = (ok: boolean) => {
    if (answer < 0) {
      return '待选择';
    }
    return ok ? '匹配' : '再试一次';
  };
  switch (scene) {
    case 'bridge': {
      const openings = b === 1 ? 0 : Number(v > 52) * 2 + Number(v > 70) * 2;
      return [
        value,
        b ? '实肩对照' : '敞肩拱',
        openings + ' 个',
        openings ? '主拱与肩拱' : '仅主拱',
      ];
    }
    case 'cell':
      return [
        value,
        '第 ' + (pick + 1) + ' 处',
        chosen,
        structures[pick] ?? '',
      ];
    case 'cliff':
    case 'peach':
      return [value, chosen, a.result(v), judge(a.result(v) === chosen)];
    case 'cone':
      return [
        'r = ' + b + ' cm，h = ' + v + ' cm',
        pick + ' 杯',
        ((Math.PI * b * b * v * pick) / 3).toFixed(2) + ' cm³',
        pick === 3 ? '刚好装满' : pick + ' / 3',
      ];
    case 'council': {
      const vote = voteResult(s.votes);
      return [value, s.votes.join(' / '), vote.total + ' 票', vote.result];
    }
    case 'dna':
      return [
        value,
        '第 ' + (pick + 1) + ' 对',
        bases[baseAt(pick)] + ' — ' + chosen,
        '应配 ' +
          bases[matchingBase(pick)] +
          ' · ' +
          judge(answer === matchingBase(pick)),
      ];
    case 'green':
      return [value, chosen, bins[v] ?? '', judge(answer === v)];
    case 'methane':
    case 'water': {
      const n = atomCount(b);
      const water = scene === 'water';
      return [
        water ? '氧 O' : '碳 C',
        n + ' 个',
        n === (water ? 2 : 4) ? '组装完成' : '待补充',
        water ? '折线形 · 104.5°' : '正四面体 · 约 109.5°',
      ];
    }
    case 'pendulum': {
      const count = Math.min(5, Math.floor(s.elapsed / period(v) + 1e-7));
      const done = count === 5;
      return [
        value + ' · ' + b + ' g',
        s.angle + '°',
        s.elapsed.toFixed(2) + ' s · ' + count + ' 次',
        done ? (s.elapsed / 5).toFixed(3) + ' s' : '计满 5 次后读数',
      ];
    }
    case 'print':
      return [s.text, value, a.result(v), v === 3 ? s.text : '还未揭纸'];
    case 'square':
      return [
        v + ' 和 ' + b + ' 格',
        ['两直角边', '斜边', '并排对照'][pick] ?? '',
        v * v + ' + ' + b * b + ' = ' + (v * v + b * b) + ' 格²',
        Number(Math.hypot(v, b).toFixed(2)) + ' 格',
      ];
    default:
      throw new Error('课例未接入讲台');
  }
}
export function canRecord(s: Inquiry) {
  if (s.scene === 'pendulum') {
    return s.elapsed >= 5 * period(s.value) - 1e-7;
  }
  if (choicesFor(s).length) {
    return s.answer >= 0;
  }
  if (s.scene === 'print') {
    return [...s.text].length === 6;
  }
  return true;
}
