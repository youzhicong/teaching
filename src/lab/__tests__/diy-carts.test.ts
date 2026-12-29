import { mount } from '@vue/test-utils';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { topics } from '../course/catalog';
import {
  cartModel,
  cartParts,
  cartSetup,
  cartsFromLesson,
  cartsFromShelf,
  cartsLink,
  flagWidth,
  gapForPosition,
  parseCarts,
  toggleCart,
  validCartsLink,
} from '../guide/carts';
import Bench from '../guide/carts.vue';
import { kit } from '../guide/kits';

afterEach(() => {
  vi.unstubAllGlobals();
});
describe('双车碰撞台', () => {
  it('两节课所有实验点均保持原有读数', () => {
    for (const scene of ['collision', 'momentum']) {
      const topic = topics[scene];
      if (!topic) {
        throw new Error('课例缺失');
      }
      for (let i = 0; i <= (scene === 'collision' ? 20 : 16); i++) {
        for (let j = 0; j <= (scene === 'collision' ? 10 : 7); j++) {
          const a = scene === 'collision' ? i / 20 : i / 2;
          const b = scene === 'collision' ? 1 + j / 2 : 0.5 + j / 2;
          const s = parseCarts(cartsFromLesson(scene, a, b).slice(1));
          const r = cartModel(s);
          expect(r.vb).toBeCloseTo(topic.read(a, b));
          expect(r.moving).toBe(s.speed > 0);
        }
      }
    }
  });
  it('粘扣和碰撞头互斥，单选通用量具不触发，缺件不能发车', () => {
    expect(cartsFromShelf(['电子秤', '数字计时器'])).toBeUndefined();
    for (const scene of ['momentum', 'collision']) {
      const link = cartsFromShelf(kit(scene));
      expect(link).toBeTruthy();
      const selected = parseCarts(link?.slice(1) ?? '');
      expect(selected.parts.toSorted()).toEqual(kit(scene).toSorted());
      expect(cartModel(selected).ready).toBe(true);
    }
    const s = toggleCart(cartSetup(), '粘扣');
    expect(s.parts).not.toContain('碰撞头');
    expect(cartModel(s).e).toBe(0);
    expect(cartModel(toggleCart(s, '粘扣')).ready).toBe(false);
    expect(cartModel(toggleCart(s, '导轨')).at(5).time).toBe(0);
    expect(toggleCart({ ...s, a: 4 }, '砝码组').a).toBe(1);
  });
  it('规范地址往返，错误量程与伪造地址不能进入实验本', () => {
    const s = { ...cartSetup(), a: 4, b: 3.5, speed: 7.5, e: 0.15, gap: 1.4 };
    const url = cartsLink(s);
    expect(validCartsLink(url)).toBe(true);
    expect(parseCarts(url.slice(1))).toEqual(s);
    for (const bad of [
      url + '/',
      url.replace('0.15', '0.17'),
      url.replace('1.4', '1.41'),
      url.replace('/4/', '/4.5/'),
      url.replace('7.5', 'NaN'),
      url.replace('carts', 'rig'),
      url.replace('1110', '1111'),
      '#diy/carts',
      cartsLink({ ...s, speed: 0 }),
    ]) {
      expect(validCartsLink(bad)).toBe(false);
    }
    expect(gapForPosition(20)).toBe(0.5);
    expect(gapForPosition(-10)).toBe(1.5);
    expect(gapForPosition(0.73)).toBe(1.2);
  });
  it('相对速率和总动量一致，首个挡块前不重叠，双门首次计时与速度相符', () => {
    for (const a of [0.5, 2, 4]) {
      for (const b of [0.5, 2, 4]) {
        for (const e of [0, 0.05, 0.65, 1]) {
          const s = { ...cartSetup(), a, b, e, speed: 8 };
          const r = cartModel(s);
          expect(r.momentumAfter).toBeCloseTo(r.momentum);
          expect(r.vb - r.va).toBeCloseTo(e * s.speed);
          expect(r.loss).toBeCloseTo(
            ((1 - e ** 2) * a * b * s.speed ** 2) / (2 * (a + b)),
          );
          const m = r.at(r.touch);
          expect(m.xb - m.xa).toBeCloseTo(0.6);
          expect(m.post).toBe(true);
          expect(m.bMs).toBeUndefined();
          const last = r.at(Infinity);
          expect(last.time).toBe(r.end);
          expect(last.xa).toBeGreaterThanOrEqual(0.29999);
          expect(last.xb).toBeLessThanOrEqual(4.50001);
          expect(last.xb - last.xa).toBeGreaterThanOrEqual(0.59999);
          expect(last.aMs).toBeCloseTo((1000 * flagWidth) / s.speed);
          expect(last.bMs).toBeCloseTo((1000 * flagWidth) / r.vb);
        }
      }
    }
  });
  it('取下门、片、表任一项都取消计时，物理结果不变', () => {
    for (const item of cartParts.filter((name) =>
      ['光电门', '数字计时器', '遮光片'].includes(name),
    )) {
      const r = cartModel(toggleCart(cartSetup(), item));
      expect(r.at(Infinity)).toMatchObject({
        aMs: undefined,
        bMs: undefined,
        va: 0,
        vb: 4,
      });
    }
  });
  it('慢放跨越接触时停在碰后瞬间，能记录、复现和重新比较', async () => {
    let tick: FrameRequestCallback = () => {};
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      tick = fn;
      return 1;
    });
    const w = mount(Bench, { props: { route: 'diy/carts' } });
    try {
      const record = w.get('.record');
      expect(record.attributes('disabled')).toBeDefined();
      await w.get('.play').trigger('click');
      tick(performance.now() + 10000);
      await w.vm.$nextTick();
      expect(w.get('.elapsed').text()).toContain('0.300');
      await record.trigger('click');
      const row =
        w.emitted<[{ condition: string; result: string; url: string }]>(
          'note',
        )?.[0]?.[0];
      expect(row?.url).toBe(cartsLink(cartSetup()));
      expect(row?.result).toContain('动能减少 0 J');
      expect(record.attributes('disabled')).toBeDefined();
      await w.get('[aria-label="恢复系数"]').setValue('0.5');
      await w.get('.controls button:nth-child(3)').trigger('click');
      await record.trigger('click');
      expect(w.get('.history p').text()).toContain('只改变了恢复系数');
      await w.get('.history button:last-child').trigger('click');
      expect(
        w.get<HTMLInputElement>('[aria-label="恢复系数"]').element.value,
      ).toBe('1');
      expect(w.get('.phase').text()).toBe('等待碰撞');
      expect(w.html()).not.toMatch(/NaN|Infinity/);
    } finally {
      w.unmount();
    }
  });
});
