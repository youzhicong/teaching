import { mount } from '@vue/test-utils';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import { soundPlan } from '../acoustics/audio';
import { kit } from '../guide/kits';
import Lab from '../guide/lab.vue';
import { linearFit, plotHint } from '../guide/line-fit';
import { journalKey, noteCondition, validNoteLink } from '../guide/notebook';
import { oscillators, phaseLag, toneSetup } from '../guide/oscillation';
import {
  checkPhysics,
  parsePhysics,
  physicsFromLesson,
  physicsFromShelf,
  physicsLink,
  physicsSample,
} from '../guide/physics-bench';
import PhysicsBench from '../guide/physics-bench.vue';
import { plotLines, transformLine } from '../guide/plot';
import { shelfLink } from '../guide/shelf';
import { draftKey, parseTask, taskAddress } from '../guide/task';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.removeItem(journalKey);
  sessionStorage.removeItem(draftKey);
});

function verify(
  scene: string,
  a: number,
  b: number,
  expected: number,
  digits: number,
) {
  const url = physicsFromLesson(scene, a, b);
  const s = parsePhysics(url.slice(1));
  expect(physicsLink(s)).toBe(url);
  expect(s.a).toBe(a);
  expect(s.b).toBe(b);
  const sample = physicsSample(url);
  const result = sample?.outputs[0];
  assert.isDefined(result);
  expect(result.value).toBeCloseTo(expected, 9);
  expect(result.digits).toBe(digits);
  const answer = result.value.toFixed(digits);
  const { note } = checkPhysics(s, answer);
  expect(note?.url).toBe(url);
  expect(note?.result).toContain(answer);
  const adjacent = (Number(answer) + 10 ** -digits).toFixed(digits);
  expect(checkPhysics(s, adjacent).note).toBeUndefined();
  return sample?.outputs[1]?.value;
}

describe('振动与波实验台', () => {
  it('全量频率与波速组合可复现，波长和周期独立核对', () => {
    for (let i = 2; i <= 20; i++) {
      for (let v = 1; v <= 20; v++) {
        const f = i / 2;
        expect(verify('wave', f, v, v / f, 3)).toBeCloseTo(1 / f, 10);
      }
    }
  });

  it('全部驱动档位的稳态相对振幅、相位与静载边界', () => {
    for (let i = 4; i <= 16; i++) {
      const natural = i / 2;
      let previous = 0;
      for (let j = 0; j <= 100; j++) {
        const f = j / 10;
        const value =
          natural ** 2 / Math.hypot(natural ** 2 - f ** 2, 0.2 * f * natural);
        const lag = verify('resonance', f, natural, value, 3);
        if (f === 0) {
          expect(lag).toBeUndefined();
          continue;
        }
        assert.isDefined(lag);
        expect(lag).toBeGreaterThan(previous);
        expect(lag).toBeLessThan(180);
        previous = lag;
      }
      expect(phaseLag(natural, natural)).toBeCloseTo(Math.PI / 2);
    }
  });

  it('声源全量正负速度和频率下，接收音与波面间距相乘恒为声速', () => {
    for (let v = -120; v <= 120; v += 5) {
      for (let f = 200; f <= 800; f += 10) {
        const spacing = (340 - v) / f;
        const measured = verify('doppler', v, f, 340 / spacing, 2);
        expect(measured).toBeCloseTo(spacing, 10);
        const s = parsePhysics(physicsFromLesson('doppler', v, f).slice(1));
        const actual = soundPlan(toneSetup(s, false), 'actual')[0];
        const received = soundPlan(toneSetup(s, true), 'actual')[0];
        expect(actual?.hz).toBe(f);
        assert.isDefined(received);
        expect(received.hz * spacing).toBeCloseTo(340, 8);
      }
    }
  });

  it('不接受越界、半档、缺件、非规范链接或含单位的答案', () => {
    for (const profile of oscillators) {
      const { scene, key } = profile;
      const s = parsePhysics('diy/' + key);
      const { x, y } = s.lesson;
      for (const a of [
        x[2] - 1,
        x[3] + 1,
        x[2] + (x[5] ?? 1) / 2,
        Number.NaN,
      ]) {
        expect(physicsFromLesson(scene, a, s.b)).toBe('');
      }
      for (const b of [y[2] - 1, y[3] + 1, y[2] + (y[5] ?? 1) / 2, Infinity]) {
        expect(physicsFromLesson(scene, s.a, b)).toBe('');
      }
      const url = physicsLink(s);
      expect(physicsFromShelf(profile, ['信号发生器'])).toBeUndefined();
      const partial = physicsFromShelf(profile, [profile.matches[0]]);
      assert.isDefined(partial);
      expect(parsePhysics(partial.slice(1)).parts).toEqual([
        profile.matches[0],
      ]);
      for (const invalid of [
        partial,
        url + '/more',
        url + '.0',
        url.replace('/1', '/2'),
      ]) {
        expect(validNoteLink(invalid)).toBe(false);
        expect(physicsSample(invalid)).toBeUndefined();
      }
      for (const answer of ['', '1e0', 'NaN', '1 Hz', '-1', '1.2.3']) {
        expect(checkPhysics(s, answer).note).toBeUndefined();
      }
    }
    expect(physicsFromLesson('sound', 440, 2)).toBe('');
  });

  it.each(oscillators)(
    '$scene 从器材架进入并完成短链接中的三组对照',
    async ({ scene, key }) => {
      const path = '#diy/task/' + scene;
      const task = parseTask(path.slice(1));
      assert.isDefined(task);
      expect(taskAddress(task, 'https://school.test/')).toBe(
        'https://school.test/' + path,
      );
      expect(task.urls).toHaveLength(3);
      const w = mount(Lab, {
        props: {
          route: shelfLink(kit(scene)).slice(1),
          lessons: [
            {
              title: scene,
              scene,
              lessonId: 1,
              book: '',
              stage: '高中',
              subject: '物理',
              published: true,
              summary: '',
            },
          ],
        },
      });
      try {
        const url =
          w
            .get('.mix-option a[href^="#diy/' + key + '/"]')
            .attributes('href') ?? '';
        expect(validNoteLink(url)).toBe(true);
        await w.setProps({ route: url.slice(1) });
        await w.get('.oscillation .play').trigger('click');
        await w.get('.oscillation .parts button').trigger('click');
        expect(w.find('.measure').exists()).toBe(false);
        await w.get('.missing button').trigger('click');
        expect(w.get('.play').text()).toBe('开始观察');
        await w.setProps({ route: path.slice(1) });
        for (const [i, target] of task.urls.entries()) {
          const panel = w.getComponent(PhysicsBench);
          expect(panel.props('route')).toBe(target.slice(1));
          expect(
            panel.get('.measure input').attributes('disabled'),
          ).toBeDefined();
          await panel.get('.advance').trigger('click');
          const field = panel.get('.measure input');
          await field.setValue('9999');
          expect(panel.get('.record').attributes('disabled')).toBeDefined();
          const reading = physicsSample(target)?.outputs[0];
          assert.isDefined(reading);
          await field.setValue(reading.value.toFixed(reading.digits));
          await panel.get('.measure').trigger('submit');
          await panel.get('.measure').trigger('submit');
          expect(panel.emitted('note')).toEqual([
            [
              expect.objectContaining({
                url: target,
                condition: noteCondition(target),
              }),
            ],
          ]);
          expect(w.get('.comparison progress').attributes('value')).toBe(
            String(i + 1),
          );
          if (i < 2) {
            await w.get('.comparison .next').trigger('click');
          }
        }
        await w.get('.comparison .plot-pair').trigger('click');
        expect(w.findAll('.comparison .dot')).toHaveLength(3);
      } finally {
        w.unmount();
      }
    },
  );

  it('逐步与倍速回放共用周期轴，暂停、装卸和换参清除旧状态', async () => {
    let frame: FrameRequestCallback = () => {};
    vi.spyOn(performance, 'now').mockReturnValue(0);
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      frame = fn;
      return 1;
    });
    const cancel = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancel);
    const w = mount(PhysicsBench, {
      props: { route: physicsFromLesson('wave', 2, 12).slice(1) },
    });
    try {
      await w.get('.play + button').trigger('click');
      expect(w.get('.progress b').text()).toContain('0.25 周期 · 0.125 s');
      await w.get('.progress input').setValue('0');
      await w.get('select').setValue('2');
      await w.get('.play').trigger('click');
      frame(1500);
      await w.vm.$nextTick();
      expect(w.get('.progress b').text()).toContain('2.00 周期 · 1.000 s');
      await w.get('.play').trigger('click');
      expect(cancel).toHaveBeenCalledWith(1);
      expect(w.get('.play').text()).toBe('继续');
      await w.get('.play').trigger('click');
      frame(1500);
      await w.vm.$nextTick();
      expect(w.get('.play').text()).toBe('重新观察');
      await w.get('.measure input').setValue('6.000');
      await w.get('aside input').setValue('4');
      expect(w.get<HTMLInputElement>('.measure input').element.value).toBe('');
      expect(w.get('.play').text()).toBe('开始观察');
      expect(w.emitted('note')).toBeUndefined();
    } finally {
      w.unmount();
    }
  });

  it('零频共振只测静态响应，切换到固有频率时恢复周期和相位', async () => {
    const url = physicsFromLesson('resonance', 0, 5);
    const w = mount(PhysicsBench, { props: { route: url.slice(1) } });
    try {
      expect(w.find('.progress').exists()).toBe(false);
      expect(w.find('.advance').exists()).toBe(false);
      expect(w.text()).not.toMatch(/NaN|Infinity/u);
      await w.get('.play').trigger('click');
      await w.get('.measure input').setValue('1.000');
      await w.get('.measure').trigger('submit');
      expect(w.get('.recall').text()).not.toContain('相位');
      await w.get('aside input').setValue('5');
      expect(w.get('.metrics').text()).toContain('90.00°');
      await w.get('.recall').trigger('click');
      expect(w.get('.play').text()).toBe('读取静态位移');
    } finally {
      w.unmount();
    }
  });

  it('右侧接收器到达两次波峰后才报频率，无播放能力时仍能实测', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const w = mount(PhysicsBench, {
      props: { route: physicsFromLesson('doppler', 60, 440).slice(1) },
    });
    try {
      expect(w.get('.meters').text()).toContain('等首个波峰');
      await w.get('.listen').trigger('click');
      expect(w.text()).toContain('无法播放');
      await w.get('.progress input').setValue('700');
      expect(w.get('.meters').text()).toContain('等第二个波峰');
      await w.get('.progress input').setValue('800');
      expect(w.get('.meters').text()).toContain('534.29 Hz');
      await w.get('.advance').trigger('click');
      expect(w.get('.progress b').text()).toContain('27.27 ms');
      await w.get('.measure input').setValue('534.29');
      expect(w.get('.record').attributes('disabled')).toBeUndefined();
    } finally {
      w.unmount();
    }
  });

  it('波长对周期拟合波速，声源速度对波面间距估算声速，共振峰提醒补测', () => {
    const wave = plotLines(parseTask('diy/task/wave')?.urls ?? [])[0];
    assert.isDefined(wave);
    const line = transformLine(wave, true, false);
    const fit = linearFit(line.points);
    assert.isDefined(fit);
    expect(fit.slope).toBeCloseTo(12);
    expect(plotHint(line, fit)).toContain('12 m/s');
    expect(plotHint(wave)).toContain('横轴取倒数');
    expect(wave.points.map((p) => p.y)).toEqual([6, 3, 1.5]);
    const resonance = plotLines(parseTask('diy/task/resonance')?.urls ?? [])[0];
    assert.isDefined(resonance);
    expect(plotHint(resonance)).toContain('峰顶');
    const spacing = plotLines(parseTask('diy/task/doppler')?.urls ?? []).find(
      (row) => row.y === '右侧波面间距（m）',
    );
    assert.isDefined(spacing);
    const arrival = linearFit(spacing.points);
    assert.isDefined(arrival);
    expect(-arrival.intercept / arrival.slope).toBeCloseTo(340, 0);
    expect(plotHint(spacing, arrival)).toContain('估算声速');
    expect(plotHint(transformLine(spacing, false, true), arrival)).toBe('');
  });
});
