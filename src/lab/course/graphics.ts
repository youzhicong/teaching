import type { Point } from '../geometry';

import * as T from 'three';

import { ball, box, ring, rod, solid } from '../geometry';

export const blue = 'rgb(27,126,222)';
export const brown = 'rgb(145,79,46)';
export const gold = 'rgb(255,164,40)';
export const ink = 'rgb(27,60,78)';
export const jade = 'rgb(5,144,129)';
export const leaf = 'rgb(93,166,49)';
export const purple = 'rgb(129,87,198)';
export const red = 'rgb(228,66,48)';
export const steel = 'rgb(151,178,193)';
export const water = 'rgb(92,204,240)';
export const white = 'rgb(255,250,222)';
export function tools(g: T.Group) {
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    z = 0,
    d = 0.4,
    opacity = 1,
  ) {
    return box(g, [x, y, z], [w, h, d], color, opacity);
  }
  function orb(x: number, y: number, r: number, color: string, z = 0) {
    return ball(g, [x, y, z], r, color);
  }
  function link(a: Point, b: Point, r = 0.05, color = ink) {
    return rod(g, a, b, r, color);
  }
  function circle(
    x: number,
    y: number,
    r: number,
    color: string,
    z = 0,
    thickness = 0.04,
  ) {
    const mesh = ring(g, [x, y, z], r, color, thickness);
    mesh.rotation.x = 0;
    return mesh;
  }
  function line(
    x: number,
    y: number,
    x2: number,
    y2: number,
    color = ink,
    r = 0.04,
    z = 0,
  ) {
    return link([x, y, z], [x2, y2, z], r, color);
  }
  function cyl(
    x: number,
    y: number,
    r: number,
    h: number,
    color: string,
    z = 0,
    opacity = 1,
    top = r,
  ) {
    return solid(
      g,
      new T.CylinderGeometry(top, r, h, 40),
      [x, y, z],
      color,
      opacity,
    );
  }
  function curve(points: Point[], color: string, r = 0.04) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return solid(
      g,
      new T.TubeGeometry(path, Math.max(30, points.length * 2), r, 8, false),
      [0, 0, 0],
      color,
    );
  }
  function arrow(
    x: number,
    y: number,
    u: number,
    v: number,
    color: string,
    z = 0,
  ) {
    if (Math.hypot(v - y, u - x) < 0.00001) {
      return;
    }
    const angle = Math.atan2(v - y, u - x);
    line(x, y, u, v, color, 0.05, z);
    for (const sign of [-1, 1]) {
      const a = angle + sign * 0.48;
      line(
        u,
        v,
        u - 0.29 * Math.cos(a),
        v - 0.29 * Math.sin(a),
        color,
        0.05,
        z,
      );
    }
  }
  function wheel(x: number, y: number, r: number, z = 0) {
    circle(x, y, r, ink, z, 0.09);
    orb(x, y, 0.16, gold, z);
    for (let i = 0; i < 6; i++) {
      line(
        x,
        y,
        x + Math.cos((i * Math.PI) / 3) * r,
        y + Math.sin((i * Math.PI) / 3) * r,
        steel,
        0.033,
        z,
      );
    }
  }
  return { g, rect, orb, line, link, circle, cyl, curve, arrow, wheel };
}
export type Tools = ReturnType<typeof tools>;
