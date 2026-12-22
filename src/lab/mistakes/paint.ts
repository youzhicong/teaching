export const ink = 'rgb(27 62 67)';
export const muted = 'rgb(68 97 104)';
export const steel = 'rgb(117 145 153)';
export const teal = 'rgb(0 132 115)';
export const red = 'rgb(206 68 32)';
export const amber = 'rgb(255 182 48)';
export const green = 'rgb(103 184 90)';
export const blue = 'rgb(36 121 191)';
export const sky = 'rgb(99 189 225)';
export const paper = 'rgb(255 254 247)';
export const glass = 'rgb(174 220 230 / 25%)';
export const brown = 'rgb(143 83 37)';

export type Fill = CanvasGradient | string;
export function brush(c: CanvasRenderingContext2D) {
  function line(
    x: number,
    y: number,
    u: number,
    v: number,
    color = ink,
    w = 3,
  ) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    color: Fill,
    r = 0,
    stroke = '',
    lw = 2,
  ) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  function oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: Fill,
    stroke = '',
    lw = 2,
  ) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  function dot(x: number, y: number, r: number, color: Fill) {
    oval(x, y, r, r, color);
  }
  function text(
    s: string,
    x: number,
    y: number,
    color = ink,
    size = 16,
    max = 380,
    align: CanvasTextAlign = 'center',
  ) {
    c.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif';
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(s, x, y, max);
  }
  function ball(x: number, y: number, r: number, color: string) {
    const shine = c.createRadialGradient(
      x - r * 0.29,
      y - r * 0.36,
      0,
      x,
      y,
      r,
    );
    shine.addColorStop(0, 'white');
    shine.addColorStop(0.38, color);
    shine.addColorStop(1, ink);
    dot(x, y, r, shine);
  }
  function arrow(
    x: number,
    y: number,
    u: number,
    v: number,
    color = red,
    w = 3,
  ) {
    line(x, y, u, v, color, w);
    const a = Math.atan2(v - y, u - x);
    for (const d of [-1, 1]) {
      line(
        u,
        v,
        u - 11 * Math.cos(a + d * 0.5),
        v - 11 * Math.sin(a + d * 0.5),
        color,
        w,
      );
    }
  }
  function tube(
    x: number,
    y: number,
    w: number,
    h: number,
    level: number,
    color = sky,
  ) {
    const left = x - w / 2;
    const top = y - h;
    const water = y - level * h;
    oval(x, y + 4, w * 0.66, w * 0.069, 'rgb(32 65 64 / 11%)');
    rect(left, top, w, h, glass, 8, steel, 2.4);
    if (level > 0) {
      const liquid = c.createLinearGradient(left, top, left + w, y);
      liquid.addColorStop(0, 'rgb(225 248 255 / 65%)');
      liquid.addColorStop(1, color);
      rect(left + 3, water, w - 6, level * h - 2, liquid, 5);
      oval(x, water, w / 2 - 3, 4, color);
    }
    oval(x, top, w / 2 + 2, 5, glass, steel);
    for (let i = 1; i <= 9; i++) {
      const v = top + (h * i) / 10;
      line(left + 3, v, left + (i % 5 ? 0.14 : 0.23) * w, v, muted, 1.5);
    }
    rect(
      x + 0.28 * w,
      top + 10,
      w * 0.055,
      h - 20,
      'rgb(255 255 255 / 72%)',
      3,
    );
  }
  function path(points: number[][], color: Fill) {
    c.beginPath();
    for (const p of points) {
      c.lineTo(p[0] ?? 0, p[1] ?? 0);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  return { c, line, rect, oval, dot, text, ball, arrow, tube, path };
}
export type Pen = ReturnType<typeof brush>;
