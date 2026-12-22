import type { Overflow } from './model';

import * as T from 'three';

import { ink, jade, steel, tools, white } from '../course/graphics';
import { ring, rod, solid } from '../geometry';
import { area, blockHeight, number, read, spilling, tankArea } from './model';

function balance(g: T.Group) {
  const face = document.createElement('canvas');
  face.width = 320;
  face.height = 80;
  const ctx = face.getContext('2d');
  if (!ctx) {
    return;
  }
  const map = new T.CanvasTexture(face);
  map.colorSpace = T.SRGBColorSpace;
  const display = new T.Mesh(
    new T.PlaneGeometry(6, 1.5),
    new T.MeshBasicMaterial({ map }),
  );
  display.position.set(8, -19, 4.02);
  g.add(display);
  let shown: number | undefined;
  return (mass: number) => {
    if (mass === shown) {
      return;
    }
    shown = mass;
    ctx.fillStyle = white;
    ctx.fillRect(0, 0, 320, 80);
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.font = 'bold 66px sans-serif';
    ctx.fillText(number(mass) + ' g', 160, 62);
    map.needsUpdate = true;
  };
}

function glass(g: T.Group, x: number, base: number, r: number, h: number) {
  const { cyl } = tools(g);
  solid(
    g,
    new T.CylinderGeometry(r, r, h, 56, 1, true),
    [x, base + h / 2, 0],
    'rgb(125,195,213)',
    0.15,
  );
  ring(g, [x, base + h, 0], r, steel, 0.12);
  ring(g, [x, base, 0], r, steel, 0.14);
  cyl(x, base, r, 0.12, steel, 0, 0.4);
  for (let i = 1; i < h; i += 2) {
    rod(g, [x - 0.9, base + i, r - 0.06], [x, base + i, r + 0.01], 0.05, ink);
  }
  const liquid = cyl(x, base, r - 0.1, 1, white, 0, 0.36);
  const surface = ring(g, [x, base, 0], r - 0.1, white, 0.1);
  return (level: number, color: string) => {
    liquid.visible = level > 0;
    surface.visible = liquid.visible;
    liquid.position.y = base + level / 2;
    liquid.scale.y = level;
    liquid.material.color.set(color);
    surface.position.y = base + level;
    surface.material.color.set(color);
  };
}

// 拖动过程中只调节悬线、弹簧和液位，保留玻璃、刻度与天平贴图。
export function overflowScene(g: T.Group) {
  const { cyl, rect, curve, orb } = tools(g);
  const x = -7;
  const radius = Math.sqrt(tankArea / Math.PI);
  const side = Math.sqrt(area);
  const base = -20;
  g.rotation.set(0.12, -0.18, 0);
  g.scale.setScalar(0.15);
  g.position.y = 0.02;
  rect(-14, base - 0.42, 6, 0.8, ink, 0, 7);
  cyl(-14, 0, 0.34, 40, steel);
  rect(-10, 19.5, 9, 0.55, ink);
  cyl(x, 16.6, 1.09, 4.8, jade, 0, 0.24);
  const spring = curve(
    Array.from({ length: 81 }, (_, i) => [
      x + Math.cos(i * 0.42) * 0.72,
      (-4 * i) / 80,
      Math.sin(i * 0.42) * 0.72,
    ]),
    ink,
    0.1,
  );
  spring.position.y = 19;
  const hook = cyl(x, 15, 0.85, 0.2, jade);
  const string = cyl(x, 0, 0.075, 1, ink);
  const block = new T.Group();
  const part = tools(block);
  part.rect(x, -blockHeight / 2, side, blockHeight, steel, 0, side);
  part.rect(x, -0.15, side + 0.035, 0.3, jade, 0, side + 0.035);
  part.rect(x, -blockHeight + 0.15, side + 0.035, 0.3, ink, 0, side + 0.035);
  g.add(block);
  const fillTank = glass(g, x, base, radius, 22);
  curve(
    [
      [x + radius, 0, 0],
      [1, -1.1, 0],
      [6, -2.8, 0],
      [8, -3.5, 0],
      [8, -6, 0],
    ],
    steel,
    0.45,
  );
  const station = new T.Group();
  g.add(station);
  tools(station).rect(8, -19, 9, 2, ink, 0, 8);
  const display = balance(station);
  const cupArea = Math.PI * 2.2 ** 2;
  const fillCup = glass(station, 8, -18, 2.2, 9);
  const tray = cyl(8, base, 4.5, 0.4, steel);
  const puddle = cyl(8, base + 0.25, 4, 0.1, white);
  const drops = Array.from({ length: 5 }, () => orb(8, -6, 0.22, white));
  const ripple = ring(g, [8, base, 0], 1, white, 0.05);
  let previous: Overflow | undefined;
  let landing = base;
  let start = -Infinity;
  let end = -Infinity;
  function update(o: Overflow, now: number) {
    const t = read(o);
    const length = 2 + t.tension;
    spring.scale.y = length / 4;
    hook.position.y = 19 - length;
    block.position.y = blockHeight - o.depth;
    string.position.y = (hook.position.y + block.position.y) / 2;
    string.scale.y = hook.position.y - block.position.y;
    fillTank(20 - t.gap, t.color);
    fillCup(o.caught / cupArea, t.color);
    display?.(t.scale);
    station.position.x = o.cup ? 0 : 10;
    tray.visible = !o.cup;
    puddle.visible = !o.cup && !!o.lost;
    puddle.material.color.set(t.color);
    puddle.scale.setScalar(Math.min(1, Math.sqrt(o.lost / 50)));
    landing = o.cup ? -18 + o.caught / cupArea : base + 0.3;
    if (previous && spilling(o, previous)) {
      if (now >= end) {
        start = now;
      }
      end = now + 750;
    } else if (
      !previous ||
      previous.depth !== o.depth ||
      previous.cup !== o.cup ||
      previous.fluid !== o.fluid
    ) {
      end = -Infinity;
    }
    previous = o;
    for (const drop of drops) {
      drop.material.color.set(t.color);
    }
  }
  function animate(now: number) {
    const elapsed = now - start;
    // 液滴按下落距离加速，入杯时在当前液面处消失。
    const duration = Math.sqrt((2 * (-6 - landing)) / 1000) * 1000;
    const spacing = duration / drops.length;
    for (const [i, drop] of drops.entries()) {
      const age = elapsed - i * spacing;
      drop.visible =
        now < end && age >= 0 && now - (age % duration) < end - duration;
      if (drop.visible) {
        const u = (age % duration) / duration;
        drop.position.y = -6 + (landing + 6) * u * u;
        drop.scale.y = 1 + u;
      }
    }
    ripple.visible = now < end && elapsed >= duration;
    if (ripple.visible) {
      ripple.position.y = landing + 0.06;
      ripple.scale.setScalar(0.2 + (1.6 * ((elapsed - duration) % 240)) / 240);
    }
    return now < end;
  }
  return { update, animate };
}
