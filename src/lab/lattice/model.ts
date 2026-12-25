import { Vector3 } from 'three';

import { corners, edges, faces } from '../workshop/section';

export const structures = ['sc', 'bcc', 'fcc', 'nacl', 'cscl'] as const;
export type Kind = (typeof structures)[number];
export const titles: Record<Kind, string> = {
  sc: '简单立方',
  bcc: '体心立方',
  fcc: '面心立方',
  nacl: 'NaCl',
  cscl: 'CsCl',
};
export const places = ['顶点', '棱中点', '面心', '体心'] as const;
export type Place = (typeof places)[number];
export const choices = [1, 2, 4, 8] as const;
export type Species = 'Cl⁻' | 'Cs⁺' | 'Na⁺' | '粒子';
const pattern: Record<Kind, Partial<Record<Place, Species>>> = {
  sc: { 顶点: '粒子' },
  bcc: { 顶点: '粒子', 体心: '粒子' },
  fcc: { 顶点: '粒子', 面心: '粒子' },
  nacl: { 顶点: 'Cl⁻', 棱中点: 'Na⁺', 面心: 'Cl⁻', 体心: 'Na⁺' },
  cscl: { 顶点: 'Cl⁻', 体心: 'Cs⁺' },
};
const mid = (ids: readonly number[]) =>
  corners
    .filter((_, i) => ids.includes(i))
    .reduce((v, p) => v.add(p), new Vector3())
    .divideScalar(ids.length);
const coords: Record<Place, Vector3[]> = {
  顶点: corners,
  棱中点: edges.map(mid),
  面心: faces.map(mid),
  体心: [new Vector3()],
};

export interface Site {
  id: number;
  band: number;
  pos: Vector3;
  species: Species;
  place: Place;
}
// 每落在一对相邻晶胞的分界平面上，多一个二等分方向。第一个区域指向本胞内部。
export function regions(p: Vector3) {
  const options = (v: number) => (v ? [-v, v] : [0]);
  const pieces: Vector3[] = [];
  for (const x of options(p.x)) {
    for (const y of options(p.y)) {
      for (const z of options(p.z)) {
        pieces.push(new Vector3(x, y, z));
      }
    }
  }
  return pieces;
}
export function lattice(kind: Kind) {
  const sites: Site[] = [];
  const bands = places.flatMap((place) => {
    const species = pattern[kind][place];
    if (!species) {
      return [];
    }
    const band = (sites.at(-1)?.band ?? -1) + 1;
    const members = coords[place].map((pos) => {
      const site = { id: sites.length, band, pos, place, species };
      sites.push(site);
      return site;
    });
    const first = members[0];
    if (!first) {
      throw new Error('晶胞缺少位点');
    }
    return [{ place, species, members, share: regions(first.pos).length }];
  });
  const species = [...new Set(bands.map((b) => b.species))];
  return { sites, bands, species };
}
export interface Work {
  kind: Kind;
  focus: number;
  marked: number[];
  divisors: number[];
}
export interface Entry extends Work {
  slot: number;
  group: string;
  totals: number[];
  reason: string;
}
export function fresh(kind: Kind): Work {
  const model = lattice(kind);
  return { kind, focus: 3, marked: [], divisors: model.bands.map(() => 1) };
}
export function work(s: Work): Work {
  return {
    kind: s.kind,
    focus: s.focus,
    marked: [...s.marked],
    divisors: [...s.divisors],
  };
}
export function pick(s: Work, id: number): Work {
  if (!lattice(s.kind).sites[id]) {
    return s;
  }
  const marked = s.marked.includes(id)
    ? s.marked.filter((i) => i !== id)
    : [...s.marked, id];
  return { ...s, focus: id, marked };
}
export function count(s: Work) {
  const grid = lattice(s.kind);
  const marked = new Set(s.marked);
  const rows = grid.bands.map((b, i) => {
    const missing = b.members.filter((p) => !marked.has(p.id));
    const n = b.members.length - missing.length;
    const divisor = s.divisors[i] ?? 1;
    return {
      ...b,
      missing,
      n,
      divisor,
      expected: b.members.length / b.share,
      actual: n / divisor,
    };
  });
  const sums = grid.species.map((species) => {
    const selected = rows.filter((r) => r.species === species);
    return {
      species,
      actual: selected.reduce((n, r) => n + r.actual, 0),
      expected: selected.reduce((n, r) => n + r.expected, 0),
    };
  });
  return {
    rows,
    sums,
    missing: rows.flatMap((r) => r.missing),
    wrong: rows.filter((r) => r.divisor !== r.share),
  };
}
export function outcome(s: Work) {
  return count(s)
    .sums.map((r) => r.species + ' ' + r.expected + ' 个')
    .join(' · ');
}
export function formula(s: Work) {
  const { rows, sums } = count(s);
  return sums
    .map((r) => {
      const values = rows
        .filter((b) => b.species === r.species)
        .map((b) => b.members.length + '÷' + b.share);
      return r.species + '　' + values.join(' + ') + ' = ' + r.expected;
    })
    .join('　·　');
}
export function prediction(row: Entry) {
  return lattice(row.kind)
    .species.map((label, i) => label + ' ' + row.totals[i] + ' 个')
    .join(' · ');
}
export function expression(s: Work, corrected = false) {
  return count(s)
    .rows.map((r) => {
      const n = corrected ? r.members.length : r.n;
      const by = corrected ? r.share : r.divisor;
      return r.place + ' ' + n + '÷' + by;
    })
    .join(' · ');
}
export function evaluate(row: Entry) {
  const check = count(row);
  const { sums, missing, wrong } = check;
  const arithmetic = sums.every((r, i) => row.totals[i] === r.actual);
  const totalOK = sums.every((r, i) => row.totals[i] === r.expected);
  const correct = !missing.length && !wrong.length && totalOK;
  const feedback: string[] = [];
  if (missing[0]) {
    feedback.push(
      '漏圈 ' +
        missing.length +
        ' 颗，先转动晶胞核对' +
        missing[0].place +
        '。',
    );
  }
  const b = wrong[0];
  if (b) {
    feedback.push(
      b.place +
        '由 ' +
        b.share +
        ' 个晶胞共享，每颗计 ' +
        (b.share === 1 ? '1' : '1/' + b.share) +
        '。',
    );
  }
  if (!correct && totalOK) {
    feedback.push('总数碰巧相同，过程仍需订正。');
  } else if (!arithmetic) {
    const sum = sums.map((r) => r.species + ' ' + r.actual).join('、');
    feedback.push('按本组圈点和分母应得' + sum + '，请核对加法。');
  }
  if (correct) {
    if (row.kind === 'nacl') {
      feedback.push('两种离子各 4 个，每个晶胞含 4 个 NaCl 化学式单位。');
    } else if (row.kind === 'cscl') {
      feedback.push('顶点和体心的离子不同，不能按同种粒子的体心立方点阵归类。');
    } else {
      feedback.push('每种位置先按共享数均摊，再把同种粒子的份额相加。');
    }
  }
  return {
    ...check,
    correct,
    totalOK,
    arithmetic,
    feedback: feedback.join(''),
  };
}
export function compare(a: Entry, b: Entry) {
  if (a.kind !== b.kind) {
    const pair = [a.kind, b.kind];
    if (pair.includes('bcc') && pair.includes('cscl')) {
      return '顶点和体心的几何位置相同。比较两种晶胞中粒子的种类。';
    }
    return '两组结构不同，先看粒子占据哪些位置，再按种类分别均摊。';
  }
  if (
    a.marked.length !== b.marked.length ||
    a.marked.some((n) => !b.marked.includes(n))
  ) {
    return '两组圈点位置不同。同步转动模型，寻找背面和内部漏圈的粒子。';
  }
  const diff = a.divisors.findIndex((v, i) => b.divisors[i] !== v);
  const band = lattice(a.kind).bands[diff];
  if (band) {
    return '两组圈点相同，' + band.place + '的共享数不同。拆开这颗粒子比较。';
  }
  return '两组圈点和共享数相同。核对各项相加时有没有混入另一种离子。';
}
