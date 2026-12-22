import type { Stroke } from './lesson-log';

// 只取实验图层和板书，不录制桌面、浏览器窗口或师生输入框。
async function benchImage(svg: SVGSVGElement, width: number, height: number) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(height));
  const labels = svg.querySelectorAll('text');
  copy.querySelectorAll('text').forEach((label, index) => {
    const style = getComputedStyle(labels.item(index));
    for (const key of [
      'font-size',
      'font-weight',
      'font-family',
      'text-anchor',
      'fill',
    ]) {
      label.style.setProperty(key, style.getPropertyValue(key));
    }
  });
  const data = new XMLSerializer().serializeToString(copy);
  const url = URL.createObjectURL(new Blob([data], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function capture(desk: HTMLElement, lines: Stroke[]) {
  const output = document.createElement('canvas');
  const rect = desk.getBoundingClientRect();
  const scale = Math.min(1.5, 1024 / rect.width);
  output.width = Math.round(rect.width * scale);
  output.height = Math.round(rect.height * scale);
  const ctx = output.getContext('2d');
  if (!ctx || !output.width || !output.height) {
    return '';
  }
  const canvas = desk.querySelector('canvas');
  if (canvas) {
    ctx.drawImage(canvas, 0, 0, output.width, output.height);
    for (const specimen of desk.querySelectorAll<HTMLCanvasElement>(
      '.specimen canvas',
    )) {
      const box = specimen.getBoundingClientRect();
      ctx.drawImage(
        specimen,
        (box.left - rect.left) * scale,
        (box.top - rect.top) * scale,
        box.width * scale,
        box.height * scale,
      );
    }
  } else {
    const svg = desk.querySelector<SVGSVGElement>('.bench, .illustration');
    if (!svg) {
      return '';
    }
    const box = svg.getBoundingClientRect();
    const width = box.width * scale;
    const height = box.height * scale;
    const image = await benchImage(svg, width, height);
    ctx.drawImage(
      image,
      (box.left - rect.left) * scale,
      (box.top - rect.top) * scale,
      width,
      height,
    );
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4 * scale;
  for (const line of lines) {
    ctx.strokeStyle = line.ink;
    ctx.beginPath();
    for (const point of line.points.trim().split(' ')) {
      const [x, y] = point.split(',').map(Number);
      if (x !== undefined && y !== undefined) {
        ctx.lineTo((x * output.width) / 1000, (y * output.height) / 700);
      }
    }
    ctx.stroke();
  }
  return output.toDataURL('image/webp', 0.91);
}
