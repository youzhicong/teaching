import { flushPromises, mount } from '@vue/test-utils';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import Lab from '../guide/lab.vue';
import { missions, reactions } from '../guide/missions';
import { journalKey } from '../guide/notebook';
import { openArchive, saveArchive } from '../guide/review-archive';
import { itinerary, maxTeams, rotationHash } from '../guide/rotation';
import {
  groupReport,
  parseGroupReport,
  readReportFile,
  receipt,
} from '../guide/rotation-report';
import { draftKey, freshProgress, saveProgress } from '../guide/task';
import * as log from '../workshop/lesson-log';

const base = 'https://example.org/?token=private#diy';
const plan = { stops: reactions, minutes: 8, groups: 6 };
const hash = rotationHash(plan);
const file = (s: string, name = '轮换报告.txt') =>
  new File(['\uFEFF', s], name, { type: 'text/plain' });
const keys = new Set<string>();
function sample(
  team: number,
  count: number,
  explanation = '已核对',
  layout = plan,
) {
  const scope = rotationHash(layout, team);
  keys.add(draftKey + scope);
  for (const v of itinerary(layout, team).slice(0, count)) {
    const p = freshProgress(v.task);
    p.results = p.results.map((_, i) => '模拟读数 ' + i);
    p.team = String(team);
    p.explanation = explanation;
    saveProgress(v.task, p, scope);
  }
  return groupReport(layout, team, base);
}
afterEach(() => {
  vi.restoreAllMocks();
  for (const key of [...keys, draftKey + hash + '/1', journalKey]) {
    sessionStorage.removeItem(key);
  }
  keys.clear();
});
describe('小组合并报告和收交表', () => {
  it('分批补交保留已有评语，不重复计数，修改版本单独列出', async () => {
    const first = sample(2, 1);
    expect(first).not.toContain('private');
    const one = await readReportFile(file(first), [], 1);
    expect(one.rows).toHaveLength(1);
    const row = one.rows[0];
    assert.isDefined(row);
    row.checked = true;
    row.feedback = '保留这条评语';
    const rest = await readReportFile(
      file(sample(2, 3), '新文件.txt'),
      one.rows,
      2,
    );
    expect(rest.skipped).toBe(1);
    expect(rest.rows).toHaveLength(2);
    const all = [...one.rows, ...rest.rows];
    const grid = receipt(plan, all);
    expect(grid).toMatchObject({
      received: 3,
      complete: 1,
      checked: 1,
      duplicates: 0,
    });
    const revised = await readReportFile(
      file(sample(2, 1, '修订说明')),
      all,
      4,
    );
    expect(revised.rows).toHaveLength(1);
    expect(receipt(plan, [...all, ...revised.rows])).toMatchObject({
      received: 3,
      duplicates: 1,
      checked: 0,
    });
    const archive = saveArchive(all, row.key);
    const restored = await openArchive(file(archive, '批阅.json'));
    expect(restored?.reports[0]?.feedback).toBe('保留这条评语');
    expect(restored?.reports[0]?.rotation).toBe(hash);
    expect(
      await openArchive(
        file(
          archive.replaceAll('precipitate,rate,balance', 'ac,rate,balance'),
          '损坏.json',
        ),
      ),
    ).toBeUndefined();
  });
  it('整份校验顺序、组号、完整性和任务，不接受拼接或无效方案', async () => {
    const text = sample(1, 3);
    expect(parseGroupReport(text.replaceAll('\n', '\r\n'))).toHaveLength(3);
    for (const broken of [
      text.replace('实验小组 1', '实验小组 2'),
      text.replace('precipitate,rate,balance', 'rate,precipitate,balance'),
      text.replace('precipitate,rate,balance', 'xxx'),
      text.slice(0, -8),
      text + '\n' + text,
    ]) {
      expect(parseGroupReport(broken)).toBeUndefined();
      const result = await readReportFile(file(broken), [], 1);
      expect(result.rows).toHaveLength(0);
      expect(result.error).toBeTruthy();
    }
  });
  it('支持 24 组、6 站的整班报告，组号与任务相同但方案不同的记录分开核对', async () => {
    const layout = {
      groups: maxTeams,
      minutes: 5,
      stops: missions.slice(0, 6),
    };
    const list = [];
    for (let team = 1; team <= maxTeams; team++) {
      const batch = await readReportFile(
        file(sample(team, 6, '完成', layout)),
        list,
        list.length + 1,
      );
      list.push(...batch.rows);
    }
    expect(receipt(layout, list)).toMatchObject({
      complete: 24,
      received: 144,
      total: 144,
    });
    expect(receipt(plan, list).received).toBe(0);
  });
  it('学生完成三项化学任务后下载一个文件，教师导入、定位、批注、下载本组反馈和收交表', async () => {
    const path = hash.slice(1) + '/1';
    const w = mount(Lab, { props: { route: path, lessons: [] } });
    const save = vi.spyOn(log, 'downloadLesson').mockImplementation(() => {});
    try {
      expect(w.get('.bundle').attributes('disabled')).toBeDefined();
      const click = (key: string) => w.get(key).trigger('click');
      const fill = (label: string, value: string) =>
        w.get('[aria-label="' + label + '"]').setValue(value);
      for (const [j, measure] of [
        { key: 'ion-cup', label: '沉淀理论量', data: ['2', '4', '4'] },
        {
          key: 'rate-cell',
          label: '剩余浓度',
          data: ['0.6065', '0.3679', '0.2231'],
        },
        { key: 'eq-cell', label: '平衡产物浓度', data: ['0.4', '0.6', '0.8'] },
      ].entries()) {
        await w.setProps({ route: path + '/' + (j + 1) });
        for (const [i, value] of measure.data.entries()) {
          if (j === 0) {
            await click('.ion-cup .mix');
          }
          await click('.' + measure.key + ' .advance');
          await fill(measure.label, value);
          if (j === 0) {
            await fill('剩余离子', ['Cl⁻', '均无剩余', 'Ag⁺'][i] ?? '');
          }
          expect(
            w.get('.reaction .record').attributes('disabled'),
          ).toBeUndefined();
          await w.get('form.measure').trigger('submit');
          expect(w.get('.comparison progress').attributes('value')).toBe(
            String(i + 1),
          );
          if (i < 2) {
            await click('.comparison .next');
          }
        }
        await fill('解释与结论', '本站结论 ' + j);
        if (j === 1) {
          await click('.plot-pair');
          await w.get('[aria-label="浓度取对数"]').setValue(true);
          await w.get('[aria-label="拟合直线"]').setValue(true);
          expect(w.get('.plot .hint').text()).toContain('半衰期');
        }
        await w.setProps({ route: path });
      }
      await click('.bundle');
      const bundle = save.mock.calls[0]?.[1] ?? '';
      expect(parseGroupReport(bundle)).toHaveLength(3);
      await w.setProps({ route: 'diy/review' });
      const input = w.get<HTMLInputElement>('[aria-label="选择对照报告"]');
      Object.defineProperty(input.element, 'files', {
        value: [file(bundle), file(sample(2, 1, '其他组的结论'))],
        configurable: true,
      });
      await input.trigger('change');
      await flushPromises();
      expect(w.get('.receipt .totals').text()).toContain('已收 4 / 18');
      await click('[aria-label="查看第1组B站报告2"]');
      expect(w.get('.review article').text()).toContain('本站结论 1');
      await w.get('.review article textarea').setValue('半衰期推算正确');
      await click('.review article .check');
      expect(w.get('.receipt .totals').text()).toContain('已阅 1 份');
      await click('.team-feedback');
      const page = save.mock.calls[1]?.[1] ?? '';
      expect(page).toContain('半衰期推算正确');
      expect(page).not.toContain('其他组的结论');
      await click('.print-receipt');
      expect(save.mock.calls[2]?.[1]).toContain('未交');
      await w.get('.receipt input').setValue(true);
      expect(w.findAll('.receipt tbody tr')).toHaveLength(5);
    } finally {
      w.unmount();
    }
  });
});
