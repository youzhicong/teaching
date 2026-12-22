import { toActivity, topics } from './course/catalog';

export interface Activity {
  control: string;
  initial: number;
  max: number;
  min: number;
  step: number;
  value: (v: number) => string;
  result: (v: number) => string;
  explain: (v: number) => string;
  question: string;
  choices: string[];
  correct: number;
}

export const period = (length: number) => 2 * Math.PI * Math.sqrt(length / 9.8);

function sequence(control: string, options: string[], initial = 0) {
  return {
    control,
    initial,
    min: 0,
    max: options.length - 1,
    step: 1,
    value: (i: number) => options[i] ?? '',
  };
}

export const activities: Record<string, Activity> = {
  ...Object.fromEntries(
    Object.values(topics).map((t) => [t.scene, toActivity(t)]),
  ),
  water: {
    control: '模型拆分',
    initial: 0,
    min: 0,
    max: 100,
    step: 1,
    value: (v) => v + '%',
    result: () => 'H₂O  ·  键角约 104.5°',
    explain: (v) =>
      v > 0
        ? '沿两条键的方向拉开原子，辨认各自的位置。拆分仅用于观察构型，不表示实际化学反应。'
        : '红球代表氧原子，两个白球代表氢原子。转到侧面再转回正面，观察三个原子组成的折线。',
    question: '一个水分子中有几个氢原子？',
    choices: ['1 个', '2 个', '3 个'],
    correct: 1,
  },
  pendulum: {
    control: '摆长',
    initial: 1,
    min: 0.25,
    max: 1.5,
    step: 0.05,
    value: (v) => v.toFixed(2) + ' m',
    result: (v) => '周期约 ' + period(v).toFixed(2) + ' s',
    explain: () =>
      '小角度近似下，T ≈ 2π√(L/g)。取 g = 9.8 m/s²，忽略空气阻力。把摆长从 0.25 m 调到 1 m，比较摆动快慢。',
    question: '摆长增大到原来的 4 倍，周期约为原来的几倍？',
    choices: ['2 倍', '4 倍', '不变'],
    correct: 0,
  },
  dna: {
    control: '显示碱基对',
    initial: 14,
    min: 3,
    max: 20,
    step: 1,
    value: (v) => v + ' 对',
    result: (v) => '两条链共 ' + 2 * v + ' 个碱基',
    explain: () =>
      '两侧的长链代表糖和磷酸交替构成的骨架。横档上的两种颜色组合分别表示 A 与 T、G 与 C 配对。模型简化了螺距与沟槽。',
    question: '与腺嘌呤 A 互补配对的是哪种碱基？',
    choices: ['G', 'C', 'T'],
    correct: 2,
  },
  cone: {
    control: '圆锥的高',
    initial: 4,
    min: 1,
    max: 5,
    step: 0.1,
    value: (v) => v.toFixed(1) + ' cm',
    result: (v) => '体积约 ' + ((Math.PI * 4 * v) / 3).toFixed(2) + ' cm³',
    explain: () =>
      '底面半径固定为 2 cm。观察外部透明圆柱与内部圆锥，等底等高时圆锥体积是圆柱的三分之一，V = πr²h / 3。',
    question: '底面不变，高变为原来的 2 倍，体积如何变化？',
    choices: ['不变', '变成 2 倍', '变成 4 倍'],
    correct: 1,
  },
  lever: {
    control: '右侧力臂（水平时）',
    initial: 4,
    min: 1,
    max: 6,
    step: 1,
    value: (v) => v + ' 格',
    result: (v) =>
      '左侧 2 × 2 ' +
      ['>', '＝', '<'][Math.sign(v - 4) + 1] +
      ' 1 × ' +
      v +
      ' 右侧',
    explain: (v) =>
      v === 4
        ? '左右力矩相等，杠杆保持水平。每个钩码等重，刻度间距相等。'
        : '左端挂两个钩码，右端挂一个。移动右侧钩码使两边力矩相等。倾斜只示意转动趋势。',
    question: '左侧两个钩码距支点 2 格，右侧一个应挂在哪？',
    choices: ['1 格', '2 格', '4 格'],
    correct: 2,
  },
  peach: {
    ...sequence('行进路线', ['沿溪而行', '穿过山口', '进入村落']),
    result: (i) => ['忽逢桃花林', '初极狭，才通人', '豁然开朗'][i] ?? '',
    explain: (i) =>
      [
        '视线随溪流延伸。两岸桃花构成入境的线索。',
        '山体遮蔽了视线，狭小的入口为后面的开阔景象蓄势。',
        '房舍与田地显露。从狭窄到开阔，空间变化传递了渔人的惊喜。',
      ][i] ?? '',
    question: '文章以什么为线索串起这些景物？',
    choices: ['渔人的行踪', '季节更替', '朝代变迁'],
    correct: 0,
  },
  bridge: {
    control: '示意水位',
    initial: 25,
    min: 0,
    max: 100,
    step: 1,
    value: (v) => v + '%',
    result: (v) => (v > 75 ? '水流可通过肩拱' : '观察主拱和四个小拱'),
    explain: () =>
      '隋代李春主持建造赵州桥。主拱两肩各有两个小拱，有助于减轻桥身重量、增加过水面积。模型为结构示意，水位不是实测数据。',
    question: '敞肩拱有什么作用？',
    choices: ['堵住河道', '减重并增加泄洪能力', '加高桥墩'],
    correct: 1,
  },
  green: {
    ...sequence('选择物品', ['废纸箱', '苹果核', '废灯管', '污染纸巾']),
    result: (i) =>
      [
        '蓝色 · 可回收物',
        '绿色 · 厨余垃圾',
        '红色 · 有害垃圾',
        '灰色 · 其他垃圾',
      ][i] ?? '',
    explain: () =>
      '切换物品，观察它移到哪个投放桶上方。比较干净纸箱和被污染的纸巾，思考怎样从源头减少垃圾。具体分类以当地要求为准。',
    question: '干净的废纸箱通常应放进哪一类？',
    choices: ['厨余垃圾', '其他垃圾', '可回收物'],
    correct: 2,
  },
  square: {
    control: '直角边 a',
    initial: 3,
    min: 1,
    max: 5,
    step: 1,
    value: (v) => v + ' 格',
    result: (v) => v + '² + 4² = ' + (v * v + 16) + ' = c²',
    explain: () =>
      '蓝色和黄色正方形建在两条直角边上，绿色正方形建在斜边上。调整 a，验证两个小正方形面积之和总等于大正方形的面积。',
    question: '两条直角边长为 3 和 4 时，斜边长为多少？',
    choices: ['5', '7', '25'],
    correct: 0,
  },
  cell: {
    control: '结构分离',
    initial: 10,
    min: 0,
    max: 100,
    step: 1,
    value: (v) => v + '%',
    result: () => '植物细胞 · 结构示意',
    explain: () =>
      '外层绿色边框表示细胞壁，内侧薄层为细胞膜。蓝色大液泡占据细胞内部较大空间，紫色为细胞核，绿色椭球为叶绿体。',
    question: '哪一结构内含有细胞液？',
    choices: ['细胞壁', '液泡', '细胞核'],
    correct: 1,
  },
  methane: {
    control: '四面体棱线',
    initial: 80,
    min: 0,
    max: 100,
    step: 1,
    value: (v) => v + '%',
    result: () => 'CH₄  ·  键角约 109.5°',
    explain: () =>
      '四个氢原子位于正四面体顶点，碳原子位于中心。调低辅助棱线的不透明度，区分真正的碳氢键与几何辅助线。',
    question: '甲烷分子中四个氢原子的位置关系如何？',
    choices: ['共线', '同处一个正方形', '构成正四面体'],
    correct: 2,
  },
  cliff: {
    ...sequence('江上视角', ['泛舟江上', '明月初升', '水天相接'], 1),
    result: (i) =>
      ['清风徐来，水波不兴', '月出于东山之上', '白露横江，水光接天'][i] ?? '',
    explain: () =>
      '对照苏轼《赤壁赋》开篇的江面、山月和远天。沿小舟的方向转动视角，体会叙述怎样从眼前的静景转向辽阔的想象。',
    question: '“水光接天”主要突出了怎样的空间感？',
    choices: ['开阔辽远', '封闭逼仄', '层层阻隔'],
    correct: 0,
  },
  council: {
    ...sequence('场地方案', ['休憩长椅', '活动场地', '分区共享'], 2),
    result: (i) =>
      ['老年居民希望有休息区', '学生希望有活动空间', '协商后保留两种功能'][i] ??
      '',
    explain: () =>
      '比较三种社区空地布局，分别从老人、学生和附近住户的角度提出意见。分区共享是一种备选方案，还可以协商活动时间和噪声管理。',
    question: '制定公共空间方案前应怎样做？',
    choices: ['只询问一人', '广泛听取居民意见', '直接照搬外地做法'],
    correct: 1,
  },
  print: {
    ...sequence('印刷工序', ['拣字', '排版', '覆纸印刷', '揭纸取印'], 1),
    result: (i) =>
      ['选取单个字模', '反字排列并固定', '纸面与字模接触', '纸面呈现正字'][i] ??
      '',
    explain: () =>
      '北宋毕昇发明泥活字印刷术。对照字模和印出的文字，想一想为何要刻反字。此处省略制字、烧制、上墨等工序。',
    question: '活字比整版雕刻方便在哪里？',
    choices: ['不用纸张', '不用油墨', '可拆开重新排版'],
    correct: 2,
  },
};
