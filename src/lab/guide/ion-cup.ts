import type { Dose, Ion } from '../precipitation/model';
import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { evaluate, options, state } from '../precipitation/model';
import { snap } from './experiment';
import { kit } from './kits';

const topic = topics.precipitate;
if (!topic) {
  throw new Error('缺少离子反应与沉淀课例');
}
export const ionAxes = { silver: topic.x, chloride: topic.y };
export const ionCupParts = kit('precipitate');
const fixed = 'Ag⁺ 与 Cl⁻ 按 1∶1 完全沉淀';

export interface IonCupSetup {
  parts: string[];
  silver: number;
  chloride: number;
}

export function ionCupSetup(): IonCupSetup {
  return {
    parts: [...ionCupParts],
    silver: ionAxes.silver[4],
    chloride: ionAxes.chloride[4],
  };
}
export function ionCupLink(s: IonCupSetup) {
  const mask = ionCupParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/ion-cup', mask, s.silver, s.chloride].join('/');
}

function onScale(silver: number, chloride: number) {
  return (
    snap(ionAxes.silver, silver) === silver &&
    snap(ionAxes.chloride, chloride) === chloride
  );
}

function decode(url: string) {
  const [, , mask = '', a, b] = url.split('/');
  const s = {
    parts: ionCupParts.filter((_, i) => mask[i] === '1'),
    silver: Number(a),
    chloride: Number(b),
  };
  if (onScale(s.silver, s.chloride) && ionCupLink(s) === url) {
    return s;
  }
}
export function parseIonCup(route: string) {
  return decode('#' + route) ?? ionCupSetup();
}

export function validIonCupLink(url: string) {
  return decode(url)?.parts.length === ionCupParts.length;
}

export function ionCupFromLesson(
  scene: string,
  silver: number,
  chloride: number,
) {
  if (scene !== 'precipitate' || !onScale(silver, chloride)) {
    return '';
  }
  return ionCupLink({ parts: ionCupParts, silver, chloride });
}
export function ionCupFromShelf(picked: string[]) {
  if (!picked.includes('银离子卡') && !picked.includes('氯离子卡')) {
    return;
  }
  return ionCupLink({
    ...ionCupSetup(),
    parts: ionCupParts.filter((p) => picked.includes(p)),
  });
}

// 离子卡记录总量。两种离子的添加顺序只影响回放过程，不改变最终测点。
export function ionCupSteps(s: IonCupSetup, first: Ion = 'silver') {
  const steps: Dose[] = [
    { ion: 'silver', amount: s.silver },
    { ion: 'chloride', amount: s.chloride },
  ];
  if (first === 'chloride') {
    steps.reverse();
  }
  return steps.filter((d) => d.amount > 0);
}

export function ionCupCondition(url: string) {
  const s = decode(url);
  if (!s) {
    return '';
  }
  return (
    '银离子 ' +
    shown(s.silver, 'mmol') +
    ' · 氯离子 ' +
    shown(s.chloride, 'mmol')
  );
}

export function ionCupSample(url: string) {
  const s = decode(url) ?? ionCupSetup();
  const r = state(ionCupSteps(s));
  return {
    fixed,
    inputs: [
      { name: ionAxes.silver[0], unit: 'mmol', value: s.silver },
      { name: ionAxes.chloride[0], unit: 'mmol', value: s.chloride },
    ],
    outputs: validIonCupLink(url)
      ? [
          { name: '沉淀理论量', unit: 'mmol', value: r.solid },
          { name: '剩余银离子', unit: 'mmol', value: r.freeSilver },
          { name: '剩余氯离子', unit: 'mmol', value: r.freeChloride },
        ]
      : [],
  };
}
export function checkIonCup(
  s: IonCupSetup,
  answer: string,
  choice: string,
): { hint: string; note?: LabNote } {
  const url = ionCupLink(s);
  if (!validIonCupLink(url)) {
    return { hint: '请补齐器材，检查两张离子卡的数值。' };
  }
  const raw = answer.trim();
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw)) {
    return { hint: '每对图标表示 0.5 mmol AgCl。请按配对总数填写沉淀理论量。' };
  }
  const excess = options.find((o) => o === choice);
  if (!excess) {
    return { hint: '对照未配对的图标，选择剩余的反应离子。' };
  }
  const steps = ionCupSteps(s);
  const check = evaluate(steps, Number(raw), excess);
  if (!check.pass) {
    return { hint: check.message };
  }
  const r = state(steps);
  const result =
    '沉淀理论量 ' +
    shown(r.solid, 'mmol') +
    ' · 剩余 Ag⁺ ' +
    shown(r.freeSilver, 'mmol') +
    ' · 剩余 Cl⁻ ' +
    shown(r.freeChloride, 'mmol');
  return {
    hint: '沉淀理论量和剩余离子均正确，可以记录。',
    note: { url, condition: ionCupCondition(url), result },
  };
}
