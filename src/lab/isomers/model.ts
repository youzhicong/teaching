export const atoms = [1, 2, 3, 4, 5] as const;
export type Atom = (typeof atoms)[number];
export interface Dot {
  x: number;
  y: number;
}
export type Layout = Record<Atom, Dot>;
export interface Sketch {
  dots: Layout;
  bonds: number[];
}
export const compounds = ['正戊烷', '异戊烷', '新戊烷'] as const;
export const names = [...compounds, '不符合'] as const;
export type Guess = (typeof names)[number];
export interface Entry extends Sketch {
  group: string;
  slot: number;
  guess: Guess;
  path: Atom[];
  reason: string;
}
export const pairs = atoms.flatMap((a) =>
  atoms.filter((b) => b > a).map((b) => ({ a, b, id: 10 * a + b })),
);
export const code = (a: Atom, b: Atom) => 10 * Math.min(a, b) + Math.max(a, b);
export function layout(point: (id: Atom) => Dot): Layout {
  return { 1: point(1), 2: point(2), 3: point(3), 4: point(4), 5: point(5) };
}
const start: Layout = {
  1: { x: 113, y: 287 },
  2: { x: 305, y: 197 },
  3: { x: 499, y: 287 },
  4: { x: 696, y: 197 },
  5: { x: 493, y: 76 },
};
const chain = layout((i) => ({ x: 89 + (i - 1) * 161, y: i % 2 ? 256 : 148 }));
const ring = layout((i) => {
  const t = ((i - 1) * 2 * Math.PI) / 5;
  return { x: 411 + 213 * Math.sin(t), y: 207 - 137 * Math.cos(t) };
});
export const examples = {
  留一个碳: { dots: start, bonds: [12, 23, 34] },
  五碳长链: { dots: chain, bonds: [12, 23, 34, 45] },
  围成一圈: { dots: ring, bonds: [12, 23, 34, 45, 15] },
  全部断开: { dots: ring, bonds: [] },
};
export function sketch(s: Sketch): Sketch {
  return { dots: layout((i) => ({ ...s.dots[i] })), bonds: [...s.bonds] };
}
export function fresh() {
  return sketch(examples.留一个碳);
}
export function toggle(s: Sketch, id: number) {
  if (!pairs.some((p) => p.id === id)) {
    return s;
  }
  const bonds = s.bonds.includes(id)
    ? s.bonds.filter((e) => e !== id)
    : [...s.bonds, id];
  return { dots: s.dots, bonds };
}
export function links(bonds: number[]) {
  return pairs.filter((p) => bonds.includes(p.id));
}
export function neighbors(bonds: number[], id: Atom) {
  return atoms.filter((k) => bonds.includes(code(id, k)));
}
export function atomLabel(n: number) {
  return ['C', 'CH', 'CH₂', 'CH₃', 'CH₄'][n];
}
function formula(c: number, h: number) {
  const suffix = (n: number) =>
    n === 1 ? '' : [...String(n)].map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join('');
  return 'C' + suffix(c) + (h ? 'H' + suffix(h) : '');
}
export function pathway(path: Atom[]) {
  return path.join(' → ');
}
export function bondText(bonds: number[]) {
  return (
    links(bonds)
      .map((p) => p.a + '–' + p.b)
      .join('、') || '未连键'
  );
}
export function route(bonds: number[], path: Atom[]) {
  return (
    new Set(path).size === path.length &&
    path.every((i, k) => {
      const prev = path[k - 1];
      return !prev || bonds.includes(code(i, prev));
    })
  );
}
export function inspect(bonds: number[]) {
  // 每个碳未占用的价键按氢补齐。断开的片段各自计数，避免把混合物写成一个分子。
  const fragments: Atom[][] = [];
  const seen = new Set<Atom>();
  function collect(i: Atom, part: Atom[]) {
    if (seen.has(i)) {
      return;
    }
    seen.add(i);
    part.push(i);
    for (const j of neighbors(bonds, i)) {
      collect(j, part);
    }
  }
  for (const i of atoms) {
    if (!seen.has(i)) {
      const part: Atom[] = [];
      collect(i, part);
      fragments.push(part);
    }
  }
  const cyclic = bonds.length > atoms.length - fragments.length;
  const valid = !cyclic && fragments.length === 1;
  const symbols = fragments.map((group) =>
    formula(
      group.length,
      group.reduce((h, i) => h + 4 - neighbors(bonds, i).length, 0),
    ),
  );
  const longest: Atom[] = [];
  function visit(i: Atom, path: Atom[]) {
    const next = [...path, i];
    if (next.length > longest.length) {
      longest.splice(0, longest.length, ...next);
    }
    for (const j of neighbors(bonds, i)) {
      if (!next.includes(j)) {
        visit(j, next);
      }
    }
  }
  if (valid) {
    for (const i of atoms) {
      visit(i, []);
    }
  }
  // 五顶点的树只有三种。最长路径分别包含 5、4、3 个碳。
  const name: Guess = names[5 - longest.length] ?? '不符合';
  const branch = atoms.find((i) => neighbors(bonds, i).length > 2);
  return {
    valid,
    name,
    branch,
    cyclic,
    fragments,
    formula: symbols.join(' + '),
    longest,
    hydrogens: 20 - 2 * bonds.length,
  };
}
export function fix(bonds: number[]) {
  const g = inspect(bonds);
  if (g.cyclic) {
    return links(bonds).find(
      (p) =>
        inspect(bonds.filter((i) => i !== p.id)).fragments.length ===
        g.fragments.length,
    );
  }
  if (!g.valid) {
    return pairs.find(
      (p) =>
        !bonds.includes(p.id) &&
        inspect([...bonds, p.id]).fragments.length < g.fragments.length,
    );
  }
}
export function finding(bonds: number[]) {
  const g = inspect(bonds);
  if (g.cyclic) {
    return '出现闭环。多连一根碳碳单键会少两个氢。先断开环上的一根键。';
  }
  if (!g.valid) {
    return (
      '还有 ' +
      g.fragments.length +
      ' 个独立片段。五个碳必须连成一个分子，交叉线不代表相连。'
    );
  }
  if (!g.branch) {
    return '五个碳可一笔走完。把链弯折或倒过来画，连接关系不变。';
  }
  const count = neighbors(bonds, g.branch).length;
  const title = count === 3 ? '2-甲基丁烷' : '2,2-二甲基丙烷';
  return (
    title +
    ' · 图中 ' +
    g.branch +
    ' 号碳连着 ' +
    count +
    ' 个碳，最长链有 ' +
    g.longest.length +
    ' 个碳。'
  );
}
export function evaluate(row: Entry) {
  const g = inspect(row.bonds);
  let message = '';
  if (row.path.length) {
    if (!g.valid) {
      message = '先检查骨架，再确定主链。';
    } else if (!route(row.bonds, row.path)) {
      message = '标记中有跳步。相邻编号之间要有直接相连的键。';
    } else if (row.path.length !== g.longest.length) {
      message = '标出的链还可以更长。';
    }
  }
  const correct = row.guess === g.name && !message;
  return { correct, feedback: message + finding(row.bonds), answer: g };
}
export function titleOf(bonds: number[]) {
  const g = inspect(bonds);
  if (!g.valid) {
    return g.formula + ' · 不符合 C₅H₁₂';
  }
  return g.name + ' · 最长链 ' + g.longest.length + ' 个碳';
}
export function prediction(row: Entry) {
  return row.guess + (row.path.length ? ' · ' + pathway(row.path) : '');
}
// 按相邻关系寻找一一对应，而非用学生的图形朝向或原子编号判重。
export function match(first: number[], second: number[]) {
  if (first.length !== second.length) {
    return;
  }
  const used = new Set<Atom>();
  const map: Record<Atom, Atom> = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 };
  function assign(index: number): boolean {
    const i = atoms[index];
    if (!i) {
      return true;
    }
    for (const j of atoms) {
      if (
        used.has(j) ||
        neighbors(first, i).length !== neighbors(second, j).length
      ) {
        continue;
      }
      if (
        atoms
          .slice(0, index)
          .some(
            (k) =>
              first.includes(code(k, i)) !== second.includes(code(map[k], j)),
          )
      ) {
        continue;
      }
      map[i] = j;
      used.add(j);
      if (assign(index + 1)) {
        return true;
      }
      used.delete(j);
    }
    return false;
  }
  if (assign(0)) {
    return map;
  }
}
export function compare(a: Sketch, b: Sketch) {
  const x = inspect(a.bonds);
  const y = inspect(b.bonds);
  if (!x.valid || !y.valid) {
    return '先排除断链和闭环，确认两个骨架都是 C₅H₁₂，再判断是否为同分异构体。';
  }
  if (match(a.bonds, b.bonds)) {
    return '两组拼出的是同一种分子。按对应编号叠合，四根碳碳键全部重合，只算一种。';
  }
  return (
    '两组是构造异构体。分子式相同，最长碳链分别有 ' +
    x.longest.length +
    ' 和 ' +
    y.longest.length +
    ' 个碳。'
  );
}
export function collected(rows: Entry[]) {
  return new Set(
    rows.map((r) => inspect(r.bonds).name).filter((n) => n !== '不符合'),
  );
}
