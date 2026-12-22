import type { Board, Pin, Wire } from './board';

import { pins } from './board';

const terminals = Object.keys(pins) as Pin[];
const epsilon = 1e-8;

function reachable(start: Pin, lines: Wire[], omit = -1) {
  const seen = new Set<Pin>([start]);
  for (const pin of seen) {
    for (const [index, [a, b]] of lines.entries()) {
      if (index === omit) {
        continue;
      }
      if (pin === a) {
        seen.add(b);
      }
      if (pin === b) {
        seen.add(a);
      }
    }
  }
  return seen;
}

// 将等电位端子归并。只给连接到电源的节点列方程，悬空分支不凭空指定电位。
function network(board: Board, closed: boolean) {
  const links: Wire[] = [...board.wires, ['A+', 'A-']];
  if (closed) {
    links.push(['S1', 'S2']);
  }
  const groups = new Map<Pin, Pin>();
  for (const pin of terminals) {
    if (groups.has(pin)) {
      continue;
    }
    for (const end of reachable(pin, links)) {
      groups.set(end, pin);
    }
  }
  const node = (pin: Pin) => groups.get(pin) ?? pin;
  const loads: [Pin, Pin, number][] = [
    ['L1', 'L2', 10],
    ['K1', 'K2', board.second],
    ['R1', 'R2', board.rheostat],
  ];
  const positive = node('P+');
  const negative = node('P-');
  const short = positive === negative;
  const branches = loads.map(([a, b, r]) => ({ u: node(a), v: node(b), r }));
  const powered = new Set<Pin>([negative, positive]);
  for (const pin of powered) {
    for (const { u, v } of branches) {
      if (u === pin) {
        powered.add(v);
      }
      if (v === pin) {
        powered.add(u);
      }
    }
  }
  const floating = [...powered].filter(
    (pin) => pin !== positive && pin !== negative,
  );
  const potentials = new Map<Pin, number>([
    [negative, 0],
    [positive, short ? 0 : board.volts],
  ]);
  // 每条电阻支路贡献 (U本端 − U另一端) / R。矩阵只含至多三个电阻，且每个连通分量有固定电位。
  const matrix = floating.map((pin) => {
    const row = new Map<Pin, number>();
    let sum = 0;
    let fixed = 0;
    for (const { u, v, r } of branches) {
      if (u === v || (u !== pin && v !== pin)) {
        continue;
      }
      const other = u === pin ? v : u;
      sum += 1 / r;
      fixed += (potentials.get(other) ?? 0) / r;
      row.set(other, (row.get(other) ?? 0) - 1 / r);
    }
    row.set(pin, sum);
    return { row, fixed };
  });
  for (const [i, pin] of floating.entries()) {
    const pivot = matrix[i];
    if (!pivot) {
      continue;
    }
    const divisor = pivot.row.get(pin) ?? 0;
    if (divisor <= 0) {
      throw new Error('请检查电路中的电阻参数');
    }
    for (const item of matrix) {
      if (item === pivot) {
        continue;
      }
      const k = (item.row.get(pin) ?? 0) / divisor;
      for (const [other, value] of pivot.row) {
        item.row.set(other, (item.row.get(other) ?? 0) - value * k);
      }
      item.fixed -= pivot.fixed * k;
    }
  }
  for (const [i, pin] of floating.entries()) {
    const item = matrix[i];
    if (item) {
      potentials.set(pin, item.fixed / (item.row.get(pin) ?? 1));
    }
  }
  const voltage = (a: Pin, b: Pin) => {
    const u = potentials.get(node(a));
    const v = potentials.get(node(b));
    if (u === undefined || v === undefined) {
      return null;
    }
    return u - v;
  };
  const feed = new Map<Pin, number>();
  let total = 0;
  const currents = loads.map(([a, b, r]) => {
    const current = (voltage(a, b) ?? 0) / r;
    feed.set(a, -current);
    feed.set(b, current);
    if (node(a) === positive) {
      total += current;
    }
    if (node(b) === positive) {
      total -= current;
    }
    return Math.abs(current);
  });
  feed.set('P+', total);
  feed.set('P-', -total);
  // 在等电位节点内沿一根导线切开，汇总一侧注入的电流。并行理想导线上电流分配不唯一。
  const flow = links.map(([a, b], i) => {
    const side = reachable(a, links, i);
    if (side.has(b)) {
      return null;
    }
    let amps = 0;
    for (const terminal of side) {
      amps += feed.get(terminal) ?? 0;
    }
    return Math.abs(amps) < epsilon ? 0 : amps;
  });
  const plugged = (a: Pin, b: Pin) =>
    [a, b].every((pin) => board.wires.some((line) => line.includes(pin)));
  const ammeter =
    plugged('A+', 'A-') && !short ? (flow[board.wires.length] ?? null) : null;
  const voltmeter = plugged('V+', 'V-') && !short ? voltage('V+', 'V-') : null;
  const acrossLamp =
    (node('V+') === node('L1') && node('V-') === node('L2')) ||
    (node('V+') === node('L2') && node('V-') === node('L1'));
  const parallel =
    (node('L1') === node('K1') && node('L2') === node('K2')) ||
    (node('L1') === node('K2') && node('L2') === node('K1'));
  const [first = 0, second = 0, rheostat = 0] = currents;
  return {
    node,
    short,
    parallel,
    total,
    first,
    second,
    rheostat,
    ammeter,
    voltmeter,
    acrossLamp,
    flow: flow.slice(0, board.wires.length),
    hasA: plugged('A+', 'A-'),
    hasV: plugged('V+', 'V-'),
  };
}

export type Measurement = ReturnType<typeof solve>;
export function solve(board: Board) {
  const raw = network(board, board.closed);
  const { node, ...data } = raw;
  const {
    first,
    second,
    rheostat,
    total,
    short,
    voltmeter,
    ammeter,
    hasA,
    hasV,
    parallel,
  } = data;
  const live = total > epsilon;
  const other = board.closed ? network(board, false) : raw;
  const bypass = other.total > epsilon || other.short;
  const main = ammeter !== null && Math.abs(ammeter - total) < epsilon;
  const series =
    first > epsilon &&
    second > epsilon &&
    Math.abs(total - first) < epsilon &&
    Math.abs(total - second) < epsilon;
  const branch =
    parallel &&
    first > epsilon &&
    second > epsilon &&
    Math.abs(first + second - total) < epsilon;
  const measured = data.acrossLamp && voltmeter !== null && voltmeter > epsilon;
  const single =
    first > epsilon && second < epsilon && Math.abs(total - first) < epsilon;
  const dimmer = single && Math.abs(rheostat - total) < epsilon;
  const power = 10 * first * first;
  const ampsReversed = ammeter !== null && ammeter < -epsilon;
  const voltsReversed = voltmeter !== null && voltmeter < -epsilon;
  const shunt = node('L1') === node('L2');
  const vInSeries =
    hasV && voltmeter !== null && Math.abs(voltmeter) > epsilon && !live;
  function diagnose() {
    function issue(status: string, tip: string) {
      return { pass: false, status, tip };
    }
    if (short) {
      return issue(
        '短路保护',
        '模拟电源已隔离。检查正负极间是否只经过导线、开关或电流表。',
      );
    }
    if (bypass) {
      return issue(
        '开关失去控制',
        '断开开关后仍有通路。沿电源两端追踪导线，检查哪条路绕过了开关。',
      );
    }
    if (!board.closed) {
      return issue(
        '开关断开',
        '先预测灯的亮度与仪表示数，合上模拟开关再观察。',
      );
    }
    if (!live) {
      if (vInSeries) {
        return issue(
          '无负载电流',
          '电压表有示数但灯不亮。检查是否把高内阻的电压表串进了主回路。',
        );
      }
      return issue(
        '回路未通',
        '从电源正极出发，经过开关、负载，沿导线检查能否回到负极。',
      );
    }
    if (ammeter !== null && Math.abs(ammeter) > 1.5 + epsilon) {
      return issue(
        '电流表超量程',
        '模型电流超过表盘的 1.5 A 量程。请调低模拟电源电压再比较。',
      );
    }
    if (ampsReversed || voltsReversed) {
      return issue(
        '仪表反偏',
        (ampsReversed ? '电流表' : '电压表') +
          '极性接反。检查表的正负接线柱与电流方向。',
      );
    }
    if (hasA && ammeter === null) {
      return issue(
        '电流表被旁路',
        '另有零电阻通路绕过电流表，两路电流无法唯一确定。',
      );
    }
    if (shunt) {
      return issue(
        '甲灯被短接',
        '甲灯两端被直接连通，检查是否有导线或电流表绕过甲灯。',
      );
    }
    if (first < epsilon) {
      return issue('甲灯未点亮', '检查甲灯的两端是否都接入闭合回路。');
    }
    if (hasV && voltmeter === null) {
      return issue('电压表悬空', '检查电压表两端是否接到有确定电位的节点。');
    }
    if (board.goal === 'parallel' && !branch) {
      return issue(
        '检查并联支路',
        '两盏灯需要分别跨接在同一对节点上，比较两灯的端电压。',
      );
    }
    if (['divider', 'series'].includes(board.goal) && !series) {
      return issue(
        '检查串联路径',
        '检查两盏灯能否依次通过同一电流，注意乙灯是否被旁路。',
      );
    }
    if (['adjust', 'lamp'].includes(board.goal) && !single) {
      return issue(
        '存在其他支路',
        '本任务只让甲灯发光，检查乙灯或变阻器是否另成支路。',
      );
    }
    if (board.goal === 'adjust' && !dimmer) {
      return issue('滑片未串入', '让变阻器与甲灯通过同一电流，再调节滑片。');
    }
    if (board.goal !== 'divider' && !main) {
      return issue(
        '检查电流表',
        '干路电流应全部经过电流表。检查电流表有没有漏接或只测到一条支路。',
      );
    }
    if (['divider', 'lamp'].includes(board.goal) && !measured) {
      return issue('检查电压表', '比较甲灯和电压表各自连接的两个节点。');
    }
    const tips = {
      series: '两盏灯通过同样的电流。改变电源电压，比较两灯的功率。',
      parallel: '干路电流等于两支路电流之和。试着断开乙灯的一条导线。',
      lamp: '用甲灯两端电压除以通过它的电流，再用两者相乘计算电功率。',
      divider: '比较两灯的端电压，检查它们之和与电源电压的关系。',
      adjust: '移动滑片，比较甲灯的电流和功率怎样变化。',
    };
    return { pass: true, status: '接线通过', tip: tips[board.goal] };
  }
  return {
    ...data,
    power,
    otherPower: second * second * board.second,
    ...diagnose(),
  };
}
