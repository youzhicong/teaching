import { shown } from '../course/topic';

export const cartParts = [
  '小车',
  '导轨',
  '碰撞头',
  '粘扣',
  '砝码组',
  '电子秤',
  '光电门',
  '遮光片',
  '数字计时器',
] as const;
export type CartPart = (typeof cartParts)[number];

export interface Carts {
  parts: CartPart[];
  a: number;
  b: number;
  speed: number;
  e: number;
  gap: number;
}
export function cartSetup(): Carts {
  return {
    parts: cartParts.filter((p) => p !== '粘扣'),
    a: 1,
    b: 1,
    speed: 4,
    e: 1,
    gap: 1.2,
  };
}

const tips = ['粘扣', '碰撞头'];
function equipped(s: Carts, items: readonly string[]): Carts {
  const tip = items.findLast((p) => tips.includes(p));
  const parts = cartParts.filter((p) =>
    tips.includes(p) ? p === tip : items.includes(p),
  );
  const weights = parts.includes('砝码组');
  return { ...s, parts, a: weights ? s.a : 1, b: weights ? s.b : 1 };
}
export function toggleCart(s: Carts, p: CartPart) {
  return equipped(
    s,
    s.parts.includes(p)
      ? s.parts.filter((item) => item !== p)
      : [...s.parts, p],
  );
}
export function fillCart(s: Carts) {
  const tip = s.parts.includes('粘扣') ? '粘扣' : '碰撞头';
  return equipped(s, [...cartParts, tip]);
}
export function cartsFromShelf(picked: string[]) {
  if (!picked.some((p) => p === '小车' || tips.includes(p))) {
    return;
  }
  return cartsLink(equipped(cartSetup(), picked));
}
export function cartsFromLesson(scene: string, a: number, b: number): string {
  const s = cartSetup();
  if (scene === 'collision') {
    return cartsLink({ ...s, e: a, speed: b });
  }
  if (scene === 'momentum') {
    return cartsLink({ ...toggleCart(s, '粘扣'), speed: a, a: b });
  }
  return '';
}
export function cartsLink(s: Carts) {
  const mask = cartParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/carts', mask, s.a, s.b, s.speed, s.e, s.gap].join('/');
}

function decode(route: string): Carts | undefined {
  const [prefix, key, mask = '', ...args] = route.split('/');
  if (
    prefix !== 'diy' ||
    key !== 'carts' ||
    !/^[01]{9}$/.test(mask) ||
    args.length !== 5 ||
    !args.every((v) => /^\d(?:\.\d{1,2})?$/.test(v))
  ) {
    return;
  }
  const [a = 0, b = 0, speed = 0, e = 0, gap = 0] = args.map(Number);
  function fits(value: number, min: number, max: number, steps: number) {
    return (
      value >= min &&
      value <= max &&
      Math.abs(value * steps - Math.round(value * steps)) < 1e-8
    );
  }
  if (
    !fits(a, 0.5, 4, 2) ||
    !fits(b, 0.5, 4, 2) ||
    !fits(speed, 0, 8, 2) ||
    !fits(e, 0, 1, 20) ||
    !fits(gap, 0.5, 1.5, 10)
  ) {
    return;
  }
  const parts = cartParts.filter((_, i) => mask[i] === '1');
  const s = equipped({ a, b, speed, e, gap, parts }, parts);
  if (cartsLink(s) === '#' + route) {
    return s;
  }
}
export function parseCarts(route: string) {
  return decode(route) ?? cartSetup();
}
export function validCartsLink(url: string) {
  if (!url.startsWith('#diy/carts/')) {
    return false;
  }
  const s = decode(url.slice(1));
  return !!s && cartModel(s).ready && s.speed > 0;
}

export const gates = [1.6, 2.8] as const;
export const flagWidth = 0.05;
export const contactA = 1.9;
const contactB = 2.5;
export function gapForPosition(x: number) {
  return Math.round(Math.max(0.5, Math.min(1.5, contactA - x)) * 10) / 10;
}
export function cartModel(s: Carts) {
  const has = (p: CartPart) => s.parts.includes(p);
  const missing: string[] = [];
  for (const p of ['小车', '导轨'] as const) {
    if (!has(p)) {
      missing.push(p);
    }
  }
  if (!has('粘扣') && !has('碰撞头')) {
    missing.push('一对碰撞头或粘扣');
  }
  const sensors = has('光电门') && has('遮光片') && has('数字计时器');
  const ready = missing.length === 0;
  const moving = ready && s.speed > 0;
  const e = has('粘扣') ? 0 : s.e;
  const u = moving ? s.speed : 0;
  // 乙车静止。正方向向右，速度保留符号，均在首次到达轨端前成立。
  const va = ((s.a - e * s.b) * u) / (s.a + s.b);
  const vb = ((1 + e) * s.a * u) / (s.a + s.b);
  const momentum = s.a * u;
  const momentumAfter = s.a * va + s.b * vb;
  const energy = (s.a * u * u) / 2;
  const energyAfter = (s.a * va * va + s.b * vb * vb) / 2;
  const loss = Math.max(0, energy - energyAfter);
  const touch = moving ? s.gap / u : 0;
  // 两车长均为 0.60 m。乙车速度不小于甲车，右行时最先到达右端。
  const end = moving
    ? touch + Math.min(2 / vb, va < 0 ? 1.6 / -va : Infinity)
    : 0;
  const initial = contactA - s.gap;
  function at(seconds: number) {
    const time = Number.isNaN(seconds)
      ? 0
      : Math.max(0, Math.min(seconds, end));
    const post = moving && time >= touch;
    const xa = post ? contactA + va * (time - touch) : initial + u * time;
    const xb = post ? contactB + vb * (time - touch) : contactB;
    // 两门只锁定首次完整通过时的计时，第二辆车或反弹不覆盖初值。
    const aMs =
      sensors && moving && xaReached(time) ? (flagWidth * 1000) / u : undefined;
    const bMs =
      sensors && post && xb >= gates[1] + flagWidth / 2
        ? (flagWidth * 1000) / vb
        : undefined;
    return {
      time,
      post,
      xa,
      xb,
      va: post ? va : u,
      vb: post ? vb : 0,
      aMs,
      bMs,
    };
  }
  function xaReached(time: number) {
    return time * u >= gates[0] + flagWidth / 2 - initial;
  }
  return {
    ready,
    missing,
    moving,
    sensors,
    e,
    va,
    vb,
    momentum,
    momentumAfter,
    energy,
    energyAfter,
    loss,
    touch,
    end,
    at,
  };
}
export function cartNote(s: Carts) {
  const r = cartModel(s);
  const tip = s.parts.includes('粘扣') ? '粘扣' : '碰撞头 e = ' + r.e;
  const condition = [
    '甲 ' + shown(s.a, 'kg'),
    '乙 ' + shown(s.b, 'kg'),
    '入射 ' + shown(s.speed, 'm/s'),
    tip,
    '间距 ' + shown(s.gap, 'm'),
  ].join(' · ');
  const result = [
    '碰后甲 ' + shown(r.va, 'm/s'),
    '乙 ' + shown(r.vb, 'm/s'),
    '总动量 ' + shown(r.momentumAfter, 'kg·m/s'),
    '动能减少 ' + shown(r.loss, 'J'),
  ].join(' · ');
  return { url: cartsLink(s), condition, result };
}
