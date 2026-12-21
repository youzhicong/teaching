import { Vector3 } from 'three';

export type Point = { depth: number; x: number; y: number };
type Color = CanvasGradient | string;

// 正交观察，所有文字与拖拽命中区域共用一套投影。白板不需要 WebGL 也能操作。
export class Desk {
  ctx: CanvasRenderingContext2D;
  cx: number;
  cy: number;
  eye: Vector3;
  right: Vector3;
  scale: number;
  up: Vector3;
  constructor(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    angle: number,
    elevation: number,
    scale: number,
  ) {
    this.ctx = ctx;
    this.cx = w / 2;
    this.cy = h / 2;
    this.scale = scale;
    this.eye = new Vector3().setFromSphericalCoords(
      1,
      Math.PI / 2 - elevation,
      angle,
    );
    this.right = new Vector3(Math.cos(angle), 0, -Math.sin(angle));
    this.up = this.eye.clone().cross(this.right);
  }
  dot(p: Point, r: number, fill: Color, stroke?: string, width = 1) {
    const c = this.ctx;
    c.beginPath();
    c.arc(p.x, p.y, r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  gradient(x: number, y: number, dx: number, dy: number, colors: string[]) {
    const grad = this.ctx.createLinearGradient(x, y, x + dx, y + dy);
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
    return grad;
  }
  jewel(
    p: Point,
    r: number,
    colors = ['#fffef2', '#ffca64', '#a7530e', '#613522'],
  ) {
    const grad = this.ctx.createRadialGradient(
      p.x - r * 0.34,
      p.y - r * 0.5,
      r * 0.08,
      p.x,
      p.y,
      r,
    );
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
    this.dot(p, r, grad);
  }
  line(a: Point, b: Point, width: number, ink: Color, dash = false) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.setLineDash(dash ? [6, 6] : []);
    c.lineCap = 'round';
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke();
    c.setLineDash([]);
  }
  metal(
    a: Point,
    b: Point,
    width: number,
    colors = ['#624226', '#eab662', '#fffae5', '#d7953a', '#64300f'],
  ) {
    const d = Math.atan2(b.y - a.y, b.x - a.x);
    const x = Math.sin(d) * width;
    const y = -Math.cos(d) * width;
    this.line(
      a,
      b,
      width,
      this.gradient(a.x - x / 2, a.y - y / 2, x, y, colors),
    );
  }
  point(x: number, y: number, z: number) {
    return this.project(new Vector3(x, y, z));
  }
  polygon(points: Point[], fill: Color, stroke?: Color, width = 1) {
    const c = this.ctx;
    c.beginPath();
    for (const p of points) {
      c.lineTo(p.x, p.y);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }
  project(p: Vector3): Point {
    return {
      x: this.cx + this.scale * p.dot(this.right),
      y: this.cy - this.scale * p.dot(this.up),
      depth: p.dot(this.eye),
    };
  }
  shadow(p: Point, w: number, h: number) {
    const c = this.ctx;
    c.save();
    c.translate(p.x, p.y);
    c.scale(w, h);
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, 'rgba(41,26,9,0.41)');
    grad.addColorStop(1, 'rgba(66,36,5,0)');
    c.fillStyle = grad;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  text(
    p: Point,
    text: string,
    ink: string,
    size: number,
    dx = 0,
    dy = 0,
    italic = false,
  ) {
    const c = this.ctx;
    c.font = italic
      ? 'italic bold ' + size + 'px Georgia'
      : '600 ' + size + 'px "Microsoft YaHei",sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 3.5;
    c.strokeStyle = 'rgba(255,251,237,0.95)';
    c.strokeText(text, p.x + dx, p.y + dy);
    c.fillStyle = ink;
    c.fillText(text, p.x + dx, p.y + dy);
  }
}
