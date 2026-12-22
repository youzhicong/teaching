import type { Action, Flask } from '../flask/model';
import type { Trial } from '../workshop/lesson-log';

import { ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { eyeAt, eyeFromY } from '../flask/draw';
import {
  addWater,
  advice,
  bias,
  operate,
  prepare,
  read,
  response,
} from '../flask/model';
import { basicColumns, flaskDetails, flaskSummary } from '../flask/record';
import { filled, lineHeight } from '../flask/shape';
import { useFlask } from '../flask/use-flask';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

function run(f: Flask, ...actions: Exclude<Action['kind'], 'add' | 'eye'>[]) {
  for (const kind of actions) {
    f = operate(f, { kind });
  }
  return f;
}
describe('容量瓶定容', () => {
  it('先转移再洗涤，入瓶的液体和溶质均能逐步核对', () => {
    const a = prepare();
    expect(run(a, 'wash', 'fill', 'mix', 'remove')).toBe(a);
    const b = run(a, 'transfer');
    expect(read(b)).toMatchObject({
      residue: 0.5,
      amount: 24.5,
      volume: 122.5,
      concentration: 0.2,
    });
    expect(run(b, 'transfer')).toBe(b);
    const c = run(b, 'wash');
    expect(read(c)).toMatchObject({ residue: 0, amount: 25, volume: 140 });
    expect(run(c, 'wash')).toBe(c);
    const d = run(c, 'fill', 'align');
    expect(read(d).ok).toBe(false);
    const final = run(d, 'mix');
    expect(read(final)).toMatchObject({
      ok: true,
      volume: 250,
      amount: 25,
      concentration: 0.1,
    });
    expect(read(final).concentration).toBe(topics.molar?.read(25, 250));
  });
  it('同样到刻线，漏洗烧杯会少转移溶质，补水不能补回', () => {
    const a = run(prepare(1), 'fill', 'align', 'mix');
    expect(read(a)).toMatchObject({
      ok: false,
      volume: 250,
      amount: 24.5,
      concentration: 0.098,
    });
    expect(advice(a)).toContain('复位');
    expect(run(a, 'wash')).toBe(a);
    const b = run(prepare(1), 'wash', 'fill', 'align', 'mix');
    expect(flaskSummary([{ flask: a }, { flask: b }, {}])).toContain(
      '平视对线 2 / 2 次 · 配制完成 1 次 · 对线后仍有溶质损失 1 次',
    );
    expect(read(b).ok).toBe(true);
  });
  it('仰视、俯视看似对线，实际体积与浓度偏差方向相反', () => {
    const start = prepare(2);
    const low = run(start, 'align');
    const high = run({ ...start, eye: 1 }, 'align');
    expect(read(low)).toMatchObject({
      volume: 250.5,
      apparent: 1,
      side: 2,
      drops: 10,
    });
    expect(read(high)).toMatchObject({
      volume: 249.5,
      apparent: 1,
      side: 0,
      drops: -10,
    });
    expect(bias(low)).toBe('浓度偏低');
    expect(bias(high)).toBe('浓度偏高');
    const level = operate(high, { kind: 'eye', eye: 0 });
    expect(level.volume).toBe(249.5);
    expect(level.aligned).toBe(1);
    expect(read(level).apparent).toBe(0);
    expect(run(low, 'align')).toBe(low);
    expect(run(level, 'align').volume).toBe(250);
  });
  it('放大图的凹面最低点、瓶壁交点和眼睛共线，鼠标高度可正确反推视角', () => {
    for (const eye of [-1, 0, 1] as const) {
      for (const volume of [247, 249.5, 250, 250.5, 253]) {
        const f = { ...prepare(2), eye, volume };
        const pt = eyeAt(f);
        expect((pt.projection - pt.center) / 96).toBeCloseTo(
          (pt.y - pt.center) / (pt.x - 613),
        );
        expect(eyeFromY(f, pt.y)).toBe(eye);
        expect(Math.sign(pt.projection - 196)).toBe(1 - read(f).apparent);
        expect(pt.y).toBeGreaterThan(71);
        expect(pt.y).toBeLessThan(316);
      }
    }
  });
  it('模型液面剖面实际围成的体积与模拟计量一致', () => {
    for (const ml of [122.5, 140, 245, 247, 249.5, 250, 251.2, 253]) {
      const points = filled(ml);
      let volume = 0;
      for (const [i, b] of points.entries()) {
        const a = points[i - 1];
        if (a) {
          volume +=
            (Math.PI *
              (b.height - a.height) *
              (a.radius ** 2 + a.radius * b.radius + b.radius ** 2)) /
            3;
        }
      }
      expect(volume).toBeCloseTo(ml, 4);
    }
    expect(filled(250).at(-1)?.height).toBeCloseTo(lineHeight);
  });
  it('逐滴累加到刻线，不让非法输入扰动实验，也不能用定容按钮倒退', () => {
    let f = prepare(3);
    for (const ml of [
      0,
      -1,
      0.01,
      4.05,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]) {
      expect(addWater(f, ml)).toBe(f);
    }
    for (let i = 0; i < 20; i++) {
      f = run(f, 'drop');
    }
    expect(f.volume).toBe(250);
    f = addWater(f, 3);
    expect(run(f, 'drop', 'align', 'fill', 'remove')).toBe(f);
  });
  it('混匀后取走任意体积，浓度不变。再次加水后浓度进一步下降，溶质守恒', () => {
    let f = run(prepare(1), 'fill', 'align');
    let prior = read(f).concentration;
    for (const extra of [1, 0.05, 1.45, 0.55, 3]) {
      const over = addWater(f, extra);
      expect(over.mixed).toBe(false);
      expect(run(over, 'remove')).toBe(over);
      f = run(over, 'mix', 'remove');
      const t = read(f);
      expect(t.concentration).toBeCloseTo(read(over).concentration, 11);
      expect(t.concentration).toBeLessThan(prior);
      expect(t.residue + t.amount + f.loss).toBeCloseTo(25, 10);
      expect(t.volume).toBe(250);
      prior = t.concentration;
    }
    expect(f.removed).toBe(6.05);
  });
  it('初中核对视线和滴数，高中核对实际溶质与平均浓度', () => {
    const j = run(prepare(2, true), 'align');
    expect(response({ ...j, answer: { side: 0, drops: 10 } })).toContain(
      '平视',
    );
    expect(response({ ...j, answer: { side: 2, drops: 5 } })).toContain('0.05');
    expect(response({ ...j, answer: { side: 2, drops: 10 } })).toContain(
      '判断正确',
    );
    const f = run(addWater(prepare(3), 2), 'mix', 'remove');
    const result = (amount: number, concentration: number) =>
      response({ ...f, answer: { amount, concentration } });
    expect(result(25, 0.1)).toContain('再算溶质');
    expect(result(24.9, 0.1)).toContain('再算浓度');
    expect(result(24.9, 0.0996)).toContain('两项正确');
    expect(flaskDetails(f)).toContain('带走 0.0996 mmol');
  });
  it('教师起点不继承学生答案，视角变化不影响作答，换组与退出可复位', () => {
    const q = ref('原提问');
    const d = useFlask('labtools', q);
    d.choose(0);
    expect(d.flask.value).toBeUndefined();
    d.choose(d.first);
    d.act({ kind: 'align' });
    d.check({ amount: 25, concentration: 0.1 });
    d.check({ side: 2, drops: -1 });
    expect(d.flask.value?.answer).toBeUndefined();
    d.check({ side: 2, drops: 10 });
    d.remember();
    d.act({ kind: 'eye', eye: 0 });
    expect(d.flask.value?.answer).toEqual({ side: 2, drops: 10 });
    d.act({ kind: 'drop' });
    expect(d.flask.value?.answer).toBeUndefined();
    d.reset();
    expect(d.flask.value).toMatchObject({ volume: 250.5, eye: -1 });
    expect(d.flask.value?.answer).toBeUndefined();
    d.choose(3);
    expect(d.start.value).toBeUndefined();
    d.restore();
    expect(q.value).toBe('原提问');
  });
  it('保留定容视角、当前视线、浓度及学生回答，混合记录导出列数一致', () => {
    const flask = {
      ...run(prepare(2), 'align', 'mix'),
      eye: 0 as const,
      answer: { amount: 25, concentration: 0.0998 },
    };
    const trial = {
      group: '第三组',
      question: '仰视定容',
      prediction: '偏低',
      thought: '多加了水',
      note: '平视复核',
      inquiry: { scene: 'molar', value: 25, second: 250 },
      flask,
    } as Trial;
    const rows = [{ ...trial, flask: undefined }, trial];
    expect(entryData(trial)[1]).toBe('250.50 mL');
    expect(entryColumns({ ...trial, flask: prepare(2, true) }, [])).toBe(
      basicColumns,
    );
    const csv = experimentTable(rows, false);
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    for (const text of [
      csv,
      lessonReport('定容', ['一', '二', '三', '四'], [], rows, []),
    ]) {
      for (const word of [
        '第三组',
        '仰视定容',
        '当前平视',
        '平视复核',
        '学生填写25 mmol',
        '0.09980 mol/L',
        '两项正确',
      ]) {
        expect(text).toContain(word);
      }
    }
  });
});
