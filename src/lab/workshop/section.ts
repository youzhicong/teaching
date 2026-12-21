import { Vector3 } from 'three';

export const corners = [
  [-1, -1, 1],
  [1, -1, 1],
  [1, -1, -1],
  [-1, -1, -1],
  [-1, 1, 1],
  [1, 1, 1],
  [1, 1, -1],
  [-1, 1, -1],
].map((coords) => new Vector3().fromArray(coords));

export const edges = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
] as const;
export const faces = [
  [0, 1, 5, 4],
  [1, 2, 6, 5],
  [2, 3, 7, 6],
  [3, 0, 4, 7],
  [4, 5, 6, 7],
  [0, 3, 2, 1],
] as const;
export const directions = {
  diagonal: new Vector3(-1, 1, 1).normalize(),
  horizontal: new Vector3(0, 1, 0),
  oblique: new Vector3(-0.42, 1, 0.68).normalize(),
};
export type Direction = keyof typeof directions;
export const shapeNames = [
  '空',
  '点',
  '线段',
  '三角形',
  '四边形',
  '五边形',
  '六边形',
];

// 在边长为 2 的标准立方体中求交，再把长度和面积换算到实际棱长。
export function cut(normal: Vector3, position: number, length: number) {
  const n = normal.clone().normalize();
  const span = Math.abs(n.x) + Math.abs(n.y) + Math.abs(n.z);
  const offset = (span * position) / 100;
  const points: Vector3[] = [];
  function append(p: Vector3) {
    if (!points.some((q) => q.distanceToSquared(p) < 1e-14)) {
      points.push(p);
    }
  }
  for (const [i, j] of edges) {
    const a = corners[i] as Vector3;
    const b = corners[j] as Vector3;
    const da = n.dot(a) - offset;
    const db = n.dot(b) - offset;
    if (Math.abs(da) < 1e-9) {
      append(a);
    }
    if (Math.abs(db) < 1e-9) {
      append(b);
    }
    if (da * db < 0) {
      append(a.clone().lerp(b, da / (da - db)));
    }
  }
  const center = points
    .reduce((sum, p) => sum.add(p), new Vector3())
    .divideScalar(points.length || 1);
  const u = new Vector3(1, 0, 0).cross(n).normalize();
  const v = n.clone().cross(u);
  const polar = (p: Vector3) => {
    const rel = p.clone().sub(center);
    return Math.atan2(v.dot(rel), u.dot(rel));
  };
  points.sort((a, b) => polar(a) - polar(b));
  // 局部坐标只依赖切面，与学生旋转观察的角度无关。
  const flat = points.map((p) => [p.dot(u), p.dot(v)] as const);
  let doubleArea = 0;
  for (const [i, [x, y]] of flat.entries()) {
    const next = flat[(i + 1) % flat.length];
    if (next) {
      doubleArea += x * next[1] - y * next[0];
    }
  }
  const regular =
    Math.abs(Math.abs(n.x) - Math.abs(n.y)) < 1e-8 &&
    Math.abs(Math.abs(n.z) - Math.abs(n.y)) < 1e-8 &&
    Math.abs(offset) < 1e-8;
  let name = shapeNames[points.length] ?? '截面';
  if (regular) {
    name = '正六边形';
  } else if (points.length === 4 && n.y === 1) {
    name = '正方形';
  } else if (
    points.length === 3 &&
    Math.abs(Math.abs(n.x) - Math.abs(n.y)) < 1e-8 &&
    Math.abs(Math.abs(n.y) - Math.abs(n.z)) < 1e-8
  ) {
    name = '正三角形';
  }
  return {
    name,
    points,
    center,
    flat,
    normal: n,
    regular,
    offset,
    area: (Math.abs(doubleArea) * length ** 2) / 8,
    radius: (Math.sqrt(3) * length) / 2,
  };
}

export type Section = ReturnType<typeof cut>;

// 逐边裁剪原来的六个面。两块共用同一个截面，切到顶点时只保留一次该点。
export function clipFace(
  face: (typeof faces)[number],
  section: Section,
  side: number,
) {
  const polygon: Vector3[] = [];
  const distance = (v: Vector3) =>
    side * (v.dot(section.normal) - section.offset);
  let a = corners[face[3]] as Vector3;
  for (const i of face) {
    const b = corners[i] as Vector3;
    const da = distance(a);
    const db = distance(b);
    if ((da > 1e-9 && db < -1e-9) || (da < -1e-9 && db > 1e-9)) {
      polygon.push(a.clone().lerp(b, da / (da - db)));
    }
    if (db >= -1e-9) {
      polygon.push(b);
    }
    a = b;
  }
  return polygon;
}

export const scenes = [
  {
    title: '切掉一角',
    position: 57,
    key: 'diagonal',
    yaw: 0.29,
    pitch: 0.32,
    caption: '想象一把透明的刀，从左上角切进去。碰到的三条棱上，各亮起一个点。',
    note: '把同一面上的两个交点连起来，三条线段正好围成一个三角形。',
  },
  {
    title: '向内平移',
    position: 19,
    key: 'diagonal',
    yaw: 0.06,
    pitch: 0.43,
    caption: '方向不变，慢慢往里推。盯住三角形的角，它们越过顶点后发生了什么？',
    note: '三个角各被新的一条边截去。此时已经有六条边了，可它们还不一样长。',
  },
  {
    title: '穿过中心',
    position: 0,
    key: 'diagonal',
    yaw: 0.27,
    pitch: 0.48,
    caption: '切面刚好经过中心 O。六个交点都落在棱的中点，这次六条边一样长了。',
    note: '连接同一面上相邻的两个棱中点，得到的线段长为面对角线的一半。六个内角也都是 120°。',
  },
  {
    title: '拆分求积',
    position: 0,
    key: 'diagonal',
    yaw: -Math.PI / 4,
    pitch: Math.asin(1 / Math.sqrt(3)),
    caption:
      '让视线垂直于切面。连接中心与六个交点，数一数有多少个全等的等边三角形。',
    note: '每个小三角形的边长为 a/√2，面积为 √3a²/8。六块拼起来，正六边形面积为 3√3a²/4。',
  },
  {
    title: '套上球面',
    position: 0,
    key: 'diagonal',
    yaw: 0.33,
    pitch: 0.31,
    caption:
      '把球面套在正方体上。八个顶点都碰到球面，穿过球心的体对角线就是直径。',
    note: '先用勾股定理求面对角线 a√2，再和垂直的棱 a 组成直角三角形，得到体对角线 a√3。',
  },
] as const;
