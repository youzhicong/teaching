import type { Stage, Subject } from '@/api/teaching/model';

export type Axis = [
  name: string,
  unit: string,
  min: number,
  max: number,
  initial: number,
  step?: number,
];
type Cases = [string, string, string];
export interface Topic {
  scene: string;
  subject: Subject;
  stage: Stage;
  theme: string;
  title: string;
  model: string;
  x: Axis;
  y: Axis;
  output: string;
  unit: string;
  read: (a: number, b: number) => number;
  question: string;
  principle: string;
  evidence?: { clues: Cases; names: Cases; results: Cases };
}

export function numberText(v: number) {
  if (Math.abs(v) < 1e-12) {
    return '0';
  }
  if (Math.abs(v) < 0.001) {
    return v.toExponential(2);
  }
  return String(Number(v.toFixed(3)));
}
export function shown(v: number, unit: string) {
  return numberText(v) + (unit ? ' ' + unit : '');
}
export function ratio(axis: Axis, v: number) {
  return (v - axis[2]) / (axis[3] - axis[2]);
}
export function series(subject: Subject, stage: Stage) {
  const list: Topic[] = [];
  function measure(
    scene: string,
    theme: string,
    title: string,
    model: string,
    x: Axis,
    y: Axis,
    output: string,
    unit: string,
    read: Topic['read'],
    question: string,
    principle: string,
  ) {
    list.push({
      scene,
      subject,
      stage,
      theme,
      title,
      model,
      x,
      y,
      output,
      unit,
      read,
      question,
      principle,
    });
  }
  function observe(
    scene: string,
    theme: string,
    title: string,
    model: string,
    names: Cases,
    clues: Cases,
    results: Cases,
    question: string,
    principle: string,
  ) {
    list.push({
      scene,
      subject,
      stage,
      theme,
      title,
      model,
      x: ['观察点', '', 0, 2, 0],
      y: ['序号', '', 1, 3, 1],
      output: '判断',
      unit: '',
      read: (i) => i + 1,
      question,
      principle,
      evidence: { clues, results, names },
    });
  }
  return { list, measure, observe };
}
export function choices(t: Topic) {
  const options = t.evidence?.results;
  if (!options) {
    return [];
  }
  const start = 1 + (t.scene.length % 2);
  return [...options.slice(start), ...options.slice(0, start)];
}
export function quiz(t: Topic) {
  const { x, y, evidence } = t;
  if (evidence) {
    const items = choices(t);
    return {
      question: evidence.clues[1] + '，对应哪一项？',
      choices: items,
      correct: items.indexOf(evidence.results[1]),
    };
  }
  const a = t.read(x[2], y[4]);
  const b = t.read(x[3], y[4]);
  const d = Number(numberText(b)) - Number(numberText(a));
  let correct = 1;
  if (d !== 0) {
    correct = d > 0 ? 0 : 2;
  }
  return {
    question:
      y[0] +
      '为 ' +
      shown(y[4], y[1]) +
      ' 时，' +
      x[0] +
      '从 ' +
      shown(x[2], x[1]) +
      ' 变为 ' +
      shown(x[3], x[1]) +
      '，最终的' +
      t.output +
      '和起点相比如何？',
    choices: ['更大', '相等', '更小'],
    correct,
  };
}
