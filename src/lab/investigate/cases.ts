// 专项操作课用三条可单独检验的线索。与课例的选择题分开设计。
export type Pair = [string, string];
export const pairs: Record<string, Pair[]> = {
  pendulum: [
    ['从一侧最高点到另一侧最高点', '半个周期'],
    ['摆长增为原来的四倍，小角度摆动', '周期变成原来的两倍'],
    ['用十次完整摆动的时间估算周期', '总时间除以十'],
  ],
  dna: [
    ['两条链上对应位置的碱基配对', 'A 与 T、G 与 C'],
    ['沿一条链交替连接形成骨架', '脱氧核糖与磷酸'],
    ['两条链的延伸方向', '反向平行'],
  ],
  cone: [
    ['固定底面和高，比较圆锥与圆柱', '圆锥体积是圆柱的三分之一'],
    ['底面半径不变，高加倍', '圆锥体积加倍'],
    ['高不变，底面半径加倍', '圆锥体积变为四倍'],
  ],
  methane: [
    ['中心位置', '碳原子'],
    ['与中心相连的顶点', '四个氢原子'],
    ['中心到两个顶点的连线夹角', '约 109.5°'],
  ],
  print: [
    ['字模刻制', '镜像字形'],
    ['排版固定', '按版面组合字模'],
    ['发现一个错字', '拆出对应字模再更换'],
  ],
  slice: [
    ['沿平行于底面的平面切开', '正方形'],
    ['平面仅截去一个小角', '三角形'],
    ['过中心且垂直于体对角线', '正六边形'],
  ],
};
export const paintings = ['楼阁', '远山', '飞鸟', '霞光', '江水', '小舟'];
export const verseTasks = [
  {
    title: '用一个静景衬出一个移动的物象，写一句话。',
    first: [0, 1, 3],
    second: [2, 5],
    hint: '用远山或霞光作背景，给鸟或船配一个能表现运动的动词。',
    example: '霞光铺满江面，一只白鸟掠过山影。',
  },
  {
    title: '选取近景和远景，让视线从眼前移向天际。',
    first: [0, 5],
    second: [1, 3],
    hint: '画面近处是楼阁和小舟，远处是山与霞。可以用“越过”“望见”连接两层。',
    example: '视线越过阁前的檐角，落在暮色中的群山。',
  },
  {
    title: '让水面和天空中的一种景物互相映照。',
    first: [4],
    second: [2, 3],
    hint: '保留江水，再选飞鸟或霞光。想一想倒影、色彩或波纹如何变化。',
    example: '江水收下最后一抹霞光，波纹把它揉成碎金。',
  },
];
export const archiveTasks = [
  {
    question: '哪些材料能相互印证新渡口在四月已经实际通航？',
    key: [1, 3],
    clues: [
      ['三月告示', '拟于四月开渡，日期另行告知。'],
      ['四月账簿', '四月初五，新渡口收船资二十笔。'],
      ['六月回忆', '只记得当年春天雨水很多。'],
      ['四月日记', '四月初七，携货自新渡口乘船过江。'],
    ],
    explain: '账簿记载收费，日记记录亲历。开渡计划本身不能证明已经通航。',
  },
  {
    question: '哪两项独立材料能支持镇上在同一年使用过两种动力？',
    key: [0, 2],
    clues: [
      ['作坊账册', '本年三月，为水轮更换木叶。'],
      ['机器广告', '新式机器即将上市，敬请预订。'],
      ['工厂日志', '本年六月，蒸汽机已连续运转十日。'],
      ['后人转述', '听说旧厂的屋顶是灰色的。'],
    ],
    explain:
      '水轮维修与蒸汽机运行分别留下记录。广告并不能说明当地已经采用新机器。',
  },
  {
    question: '哪两项材料能相互支持同一座桥在九月曾经封闭维修？',
    key: [2, 3],
    clues: [
      ['七月提案', '商请修缮东桥，待议。'],
      ['十月诗稿', '秋日过桥，水清岸静。'],
      ['商人日记', '九月十二，东桥因修缮封闭，只得绕道。'],
      ['工地清册', '九月十日至十六，封东桥更换桥板。'],
    ],
    explain:
      '工地清册给出封桥日期，商人日记记录了受影响的出行。提案只能说明修桥意向。',
  },
];
export const budgets = [
  {
    green: 25,
    light: 30,
    reserve: 5,
    name: '基础维护',
    appeal: '居民希望补种绿地，同时保留夜间照明和维护经费。',
  },
  {
    green: 20,
    light: 40,
    reserve: 10,
    name: '夜间通行',
    appeal: '夜间通行需求增加，先保证照明底线。',
  },
  {
    green: 40,
    light: 25,
    reserve: 10,
    name: '夏季遮阴',
    appeal: '增加遮阴空间，同时保证主路照明和后期维护。',
  },
];
// 三片样地，每格一平方米，数字为该格的总株数。
export const meadows = [
  [1, 3, 2, 1, 4, 9, 3, 2, 5, 10, 7, 4, 3, 8, 1, 1],
  [2, 8, 7, 2, 3, 7, 8, 3, 2, 8, 7, 2, 3, 7, 8, 3],
  [8, 7, 2, 1, 9, 6, 4, 3, 7, 6, 2, 1, 5, 4, 3, 2],
];
export function plants(cell: number, version: number) {
  const n = meadows[version]?.[cell] ?? 0;
  return Array.from({ length: n }, (_, i) =>
    cell % 3 === 0 ? 0 : (i + cell + version) % 3,
  );
}
export function fieldValue(scene: string, marks: number[], version: number) {
  const species = marks.flatMap((i) => plants(i, version));
  return scene === 'richness'
    ? new Set(species).size
    : species.length / marks.length;
}
export function randomCells() {
  const ids = Array.from({ length: 16 }, (_, i) => i);
  const result: number[] = [];
  while (result.length < 4) {
    const [draw] = ids.splice(Math.floor(Math.random() * ids.length), 1);
    if (draw !== undefined) {
      result.push(draw);
    }
  }
  return result;
}
