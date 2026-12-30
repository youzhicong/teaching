import type { Setup } from '../polarization/model';
import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import {
  brightness,
  describe,
  fresh,
  levels,
  output,
  placements,
  show,
} from '../polarization/model';
import { kit } from './kits';

const topic = topics.polarization;
if (!topic) {
  throw new Error('缺少偏振光课例');
}
export const angleAxis = topic.x;
export const sourceAxis = topic.y;
export const analyzerParts = kit('polarization');
export interface Analyzer extends Setup {
  parts: string[];
  natural: false;
}
export function analyzerSetup(): Analyzer {
  return {
    ...fresh(),
    natural: false,
    parts: [...analyzerParts],
    angle: angleAxis[4],
    source: sourceAxis[4],
  };
}

// 自由转盘支持 1° 微调，课内任务沿用原来的 5° 刻度。
function inRange(angle: number, source: number) {
  return (
    Number.isInteger(angle) &&
    angle >= angleAxis[2] &&
    angle <= angleAxis[3] &&
    Number.isInteger(source) &&
    source >= sourceAxis[2] &&
    source <= sourceAxis[3]
  );
}
export function analyzerLink(s: Analyzer) {
  const mask = analyzerParts.map((p) => Number(s.parts.includes(p))).join('');
  const path = ['#diy/analyzer', mask, s.angle, s.source, s.placement];
  if (s.placement !== 'out') {
    path.push(s.middle);
  }
  return path.join('/');
}
function decode(route: string): Analyzer | undefined {
  const [, , mask = '', a, b, position, extra] = route.split('/');
  const angle = Number(a);
  const source = Number(b);
  const placement = placements.find((p) => p.key === position)?.key;
  const middle = placement === 'out' ? fresh().middle : Number(extra);
  if (!placement || !inRange(angle, source) || !inRange(middle, source)) {
    return;
  }
  const s: Analyzer = {
    angle,
    source,
    placement,
    middle,
    natural: false,
    parts: analyzerParts.filter((_, i) => mask[i] === '1'),
  };
  if (analyzerLink(s) === '#' + route) {
    return s;
  }
}
export function parseAnalyzer(route: string) {
  return decode(route) ?? analyzerSetup();
}
export function analyzerFromLesson(scene: string, a: number, b: number) {
  if (scene !== 'polarization' || !inRange(a, b) || a % (angleAxis[5] ?? 1)) {
    return '';
  }
  return analyzerLink({ ...analyzerSetup(), angle: a, source: b });
}
export function analyzerFromShelf(picked: string[]) {
  if (
    !['偏振片', '检偏器', '光强计', '旋转支架'].some((p) => picked.includes(p))
  ) {
    return;
  }
  return analyzerLink({
    ...analyzerSetup(),
    parts: analyzerParts.filter((p) => picked.includes(p)),
  });
}
export function validAnalyzerLink(url: string) {
  return (
    url.startsWith('#diy/analyzer/') &&
    decode(url.slice(1))?.parts.length === analyzerParts.length
  );
}
export function analyzerCondition(url: string) {
  const s = decode(url.slice(1));
  if (!s) {
    return '';
  }
  const path = ['起偏后光强 ' + s.source, '检偏器 ' + s.angle + '°'];
  if (s.placement !== 'out') {
    const where = s.placement === 'between' ? '中间' : '末端';
    path.push(where + '附加片 ' + s.middle + '°');
  }
  return path.join(' · ');
}
export function analyzerSample(url: string) {
  const s = parseAnalyzer(url.slice(1));
  const fixed = ['理想线偏振光', '起偏片 0°'];
  const inputs = [
    { name: '检偏器角度', unit: '°', value: s.angle },
    { name: '起偏后光强', unit: '', value: s.source },
  ];
  if (s.placement !== 'out') {
    fixed.push(s.placement === 'between' ? '中间加片' : '末端加片');
    inputs.push({ name: '附加片角度', unit: '°', value: s.middle });
  }
  return {
    fixed: fixed.join(' · '),
    inputs,
    outputs: validAnalyzerLink(url)
      ? [{ name: '透射光强', unit: '', value: output(s) }]
      : [],
  };
}

// 当读数极小时展开科学计数法，便于手机数字键盘直接输入。
export function meterText(value: number) {
  const display = show(value);
  return display.includes('e-')
    ? Number(display).toFixed(10).replace(/0+$/, '')
    : display;
}
export function checkAnalyzer(
  s: Analyzer,
  raw: string,
): { hint: string; note?: LabNote } {
  const url = analyzerLink(s);
  if (!validAnalyzerLink(url)) {
    return { hint: '请先补齐光具座上的器材。' };
  }
  const [, first, second, final] = levels(s);
  if (!raw.trim()) {
    return { hint: '读出接收屏处的光强计示数，注意区分起偏后与最终的光强。' };
  }
  const answer = Number(raw);
  if (!Number.isFinite(answer) || answer < 0 || answer > first) {
    return { hint: '请填写 0 到 ' + first + ' 之间的相对光强。' };
  }
  const displayed = Number(meterText(final));
  if (answer !== displayed && answer !== final) {
    if (answer === 0 && final > 0) {
      return { hint: '光斑很暗，但仍有透射光。再看一次数显窗的小数位。' };
    }
    if (s.placement !== 'out' && answer === Number(show(second))) {
      return { hint: '这是第二片后的光强。请读取光路末端的光强计。' };
    }
    return { hint: '请按光强计数显窗填写，表针只用于判断大致范围。' };
  }
  return {
    hint: '读数正确。' + describe(s),
    note: {
      url,
      condition: analyzerCondition(url),
      result: '透射光强 ' + show(final) + ' · 相对起偏后' + brightness(s),
    },
  };
}
