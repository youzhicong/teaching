// 截图只读课堂里的实验装置。选择区坐标相对于这张静止画面，不随窗口缩放改变。
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}
export const whole: Region = { x: 0, y: 0, width: 1, height: 1 };
const targets = [
  // 可由实验台直接指定只含装置和读数的区域，避开答题框和时间轴控件。
  ['[data-experiment-snapshot]', ''],
  ['.eq-bench > article > .evidence', ''],
  ['.photoelectric > .stage > .evidence', ''],
  ['.photoelectric > .history > .pair:has(section)', ''],
  ['.dilution > .main', '.sample'],
  ['.precipitation > .stage', '.reaction'],
  ['.polarization > .main', '.pathway'],
  ['.induction > .experiment', ''],
  ['.wave-lab > section:not(.history)', '.fringe-screen'],
  ['.ruler-bench > main > .physical-scale', ''],
  ['.investigation > .stage > article', ''],
  ['.pc-layout > .desk > .apparatus', ''],
] as const;
export function findBench(root: HTMLElement) {
  for (const [selector, focus] of targets) {
    const element = root.querySelector<HTMLElement>(selector);
    if (!element || !element.getClientRects().length) {
      continue;
    }
    const area = element.getBoundingClientRect();
    const detail = focus
      ? element.querySelector(focus)?.getBoundingClientRect()
      : undefined;
    if (!detail?.width || !detail.height) {
      return { element, initial: whole };
    }
    const x = Math.max(0, detail.left - area.left - 6);
    const y = Math.max(0, detail.top - area.top - 6);
    const width = Math.min(area.width, detail.right - area.left + 6) - x;
    const height = Math.min(area.height, detail.bottom - area.top + 6) - y;
    if (width < 40 || height < 40) {
      return { element, initial: whole };
    }
    const initial = {
      x: x / area.width,
      y: y / area.height,
      width: width / area.width,
      height: height / area.height,
    };
    return { element, initial };
  }
}
export function cropPixels(rect: Region, width: number, height: number) {
  // 比例换算后恰在整像素边界时，消除浮点数误差，避免多截一列或一行。
  const epsilon = 1e-8;
  const x = Math.max(0, Math.floor(rect.x * width + epsilon));
  const y = Math.max(0, Math.floor(rect.y * height + epsilon));
  const right = Math.min(
    width,
    Math.ceil((rect.x + rect.width) * width - epsilon),
  );
  const bottom = Math.min(
    height,
    Math.ceil((rect.y + rect.height) * height - epsilon),
  );
  if (
    ![x, y, right, bottom].every(Number.isFinite) ||
    rect.width <= 0 ||
    rect.height <= 0 ||
    right <= x ||
    bottom <= y
  ) {
    throw new Error('请重新框选有内容的区域');
  }
  return { x, y, width: right - x, height: bottom - y };
}
function blobOf(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('无法保存画面'));
      }
    }, 'image/png');
  });
}
function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx || !width || !height) {
    throw new Error('无法读取画面');
  }
  return { canvas, ctx };
}
async function decode(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
export async function cutPicture(url: string, region: Region) {
  const image = await decode(url);
  const box = cropPixels(region, image.naturalWidth, image.naturalHeight);
  const { canvas, ctx } = surface(box.width, box.height);
  ctx.drawImage(
    image,
    box.x,
    box.y,
    box.width,
    box.height,
    0,
    0,
    box.width,
    box.height,
  );
  const blob = await blobOf(canvas);
  return new File([blob], '课堂实验.png', { type: blob.type });
}

// 独立 SVG 不继承页面样式，将当前几何、颜色和字体一并固定，保留渐变、裁剪及板书。
const layout =
  `display position top right bottom left z-index box-sizing width height
  min-width min-height max-width max-height overflow margin padding border border-radius
  border-top border-right border-bottom border-left outline box-shadow background-color
  background-size background-position background-repeat color font-family font-size font-weight
  line-height letter-spacing white-space text-align vertical-align text-shadow text-overflow
  grid-template-rows grid-template-columns grid-column grid-row flex flex-direction flex-wrap
  gap align-items align-content align-self justify-content justify-items justify-self order
  opacity visibility transform transform-origin object-fit object-position isolation aspect-ratio`.split(
    /\s+/,
  );
const vector =
  `display color fill fill-opacity stroke stroke-width stroke-linejoin stroke-linecap stroke-dasharray
  stroke-dashoffset stroke-opacity stop-color stop-opacity font-family font-size font-weight
  text-anchor dominant-baseline visibility opacity filter clip-path mask-image`.split(
    /\s+/,
  );
const omit =
  'script,style,link,object,embed,iframe,video,audio,foreignObject,form,.tools,.pens,.toast,.help,.quiz,[hidden]';

function staticCopy(source: Element): Element | null {
  if (source.matches(omit)) {
    return null;
  }
  const style = getComputedStyle(source);
  const svg =
    source instanceof SVGElement && !(source instanceof SVGSVGElement);
  if (!svg && style.display === 'none') {
    return null;
  }
  let copy: HTMLElement | SVGElement;
  if (
    source instanceof HTMLCanvasElement ||
    source instanceof HTMLImageElement
  ) {
    const image = new Image();
    if (source instanceof HTMLCanvasElement) {
      image.src = source.toDataURL();
    } else {
      if (!source.complete || !source.naturalWidth) {
        return null;
      }
      const { canvas, ctx } = surface(
        source.naturalWidth,
        source.naturalHeight,
      );
      ctx.drawImage(source, 0, 0);
      image.src = canvas.toDataURL();
    }
    copy = image;
  } else if (source.matches('input,textarea,select,[contenteditable]')) {
    // 表单保留占位尺寸，不读取答案、隐藏字段或个人信息。
    copy = document.createElement('span');
  } else {
    copy = source.cloneNode(false) as HTMLElement | SVGElement;
    for (const child of source.childNodes) {
      const part =
        child instanceof Element ? staticCopy(child) : child.cloneNode();
      if (part) {
        copy.append(part);
      }
    }
  }
  copy.removeAttribute('style');
  for (const key of svg ? vector : layout) {
    const value = style.getPropertyValue(key);
    if (value) {
      copy.style.setProperty(key, value);
    }
  }
  if (!svg) {
    if (
      !style.backgroundImage.includes('url(') ||
      style.backgroundImage.startsWith('url("data:image/')
    ) {
      copy.style.backgroundImage = style.backgroundImage;
    }
    if (source.scrollTop || source.scrollLeft) {
      for (const child of copy.children) {
        if (child instanceof HTMLElement) {
          child.style.translate =
            -source.scrollLeft + 'px ' + -source.scrollTop + 'px';
        }
      }
    }
  }
  return copy;
}

export async function freezeBench(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const width = Math.round(rect.width);
  const height = Math.round(rect.height);
  // WebGL 清空缓冲区之前，必须同步复制所有画布。
  const copy = staticCopy(element);
  if (!(copy instanceof HTMLElement) || !width || !height) {
    throw new Error('没有可截取的实验画面');
  }
  Object.assign(copy.style, {
    position: 'relative',
    margin: '0',
    inset: 'auto',
    width: width + 'px',
    height: height + 'px',
    boxSizing: 'border-box',
    maxHeight: 'none',
    maxWidth: 'none',
    overflow: 'hidden',
  });
  if (
    element.classList.contains('apparatus') &&
    getComputedStyle(element).backgroundImage.includes('/models/desk.png')
  ) {
    try {
      const desk = await decode('/models/desk.png');
      const bg = surface(desk.naturalWidth, desk.naturalHeight);
      bg.ctx.drawImage(desk, 0, 0);
      copy.style.backgroundImage =
        'url("' + bg.canvas.toDataURL('image/webp', 0.88) + '")';
    } catch {
      // 本地桌面贴图不可用时沿用实验台的底色。
    }
  }
  const scale = Math.min(2, 2560 / Math.max(width, height));
  const { canvas, ctx } = surface(
    Math.round(width * scale),
    Math.round(height * scale),
  );
  const body = new XMLSerializer().serializeToString(copy);
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    canvas.width +
    '" height="' +
    canvas.height +
    '" viewBox="0 0 ' +
    width +
    ' ' +
    height +
    '"><foreignObject width="100%" height="100%">' +
    body +
    '</foreignObject></svg>';
  const image = await decode(
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
  );
  ctx.fillStyle =
    getComputedStyle(element).getPropertyValue('--ivory').trim() || 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  return blobOf(canvas);
}
