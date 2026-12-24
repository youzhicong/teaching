// @vitest-environment happy-dom
import { assert, describe, expect, it } from 'vitest';

import { cropPixels, findBench, whole } from '../workshop/bench-snapshot';

describe('实验截图坐标', () => {
  it('整张保持原图尺寸，部分像素向外取整', () => {
    expect(cropPixels(whole, 1706, 643)).toEqual({
      x: 0,
      y: 0,
      width: 1706,
      height: 643,
    });
    expect(
      cropPixels({ x: 0.25, y: 0.25, width: 0.5, height: 0.5 }, 101, 63),
    ).toEqual({
      x: 25,
      y: 15,
      width: 51,
      height: 33,
    });
  });

  it('恰好落在像素边界时不会因小数相加多截一行或一列', () => {
    expect(
      cropPixels({ x: 0.1, y: 0.1, width: 0.2, height: 0.2 }, 100, 100),
    ).toEqual({
      x: 10,
      y: 10,
      width: 20,
      height: 20,
    });
  });

  it('拖出图片的部分按四边裁掉，无有效面积时拒绝保存', () => {
    expect(
      cropPixels({ x: -0.25, y: 0.25, width: 0.75, height: 1 }, 800, 600),
    ).toEqual({
      x: 0,
      y: 150,
      width: 400,
      height: 450,
    });
    for (const change of [
      { x: 1 },
      { y: -2 },
      { x: 0.125, width: 0 },
      { height: -0.1 },
      { x: Number.NaN },
    ]) {
      expect(() => cropPixels({ ...whole, ...change }, 101, 77)).toThrow(
        /重新框选/,
      );
    }
  });
});

// happy-dom 没有排版引擎，按投影时的实际位置提供元素尺寸。
function place(element: Element, rect: DOMRect | null) {
  Object.defineProperties(element, {
    getClientRects: { value: () => (rect ? [rect] : []) },
    getBoundingClientRect: { value: () => rect },
  });
}

describe('实验截图推荐区', () => {
  it('取量筒和读数，按高清图比例换算，不包含右侧答题区', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<div class="dilution"><article class="main"><div class="sample"></div></article><aside><input value="学生姓名"></aside></div>';
    const area = root.querySelector('article');
    const sample = root.querySelector('.sample');
    assert(area && sample);
    place(area, new DOMRect(40, 120, 800, 400));
    place(sample, new DOMRect(66, 176, 748, 288));
    const target = findBench(root);
    assert(target);
    expect(target.element).toBe(area);
    expect(cropPixels(target.initial, 1600, 800)).toEqual({
      x: 40,
      y: 100,
      width: 1520,
      height: 600,
    });
  });

  it('向上滚动后仅推荐仍可见的光路，保留边距且不多截下方控件', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<div class="polarization"><article class="main"><div class="pathway"></div></article></div>';
    const area = root.querySelector('article');
    const path = root.querySelector('.pathway');
    assert(area && path);
    place(area, new DOMRect(20, 140, 800, 400));
    place(path, new DOMRect(30, 40, 780, 280));
    const target = findBench(root);
    assert(target);
    expect(cropPixels(target.initial, 800, 400)).toEqual({
      x: 4,
      y: 0,
      width: 792,
      height: 186,
    });
  });

  it('跳过被隐藏的探究材料和历史记录，只选择当前可见的实验装置', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<div class="investigation"><div class="stage"><article></article></div></div><div class="wave-lab"><section class="history">学生解释</section></div><div class="pc-layout"><section class="desk"><div class="apparatus"></div></section></div>';
    const hidden = root.querySelector('article');
    const history = root.querySelector('.history');
    const bench = root.querySelector('.apparatus');
    assert(hidden && history && bench);
    place(hidden, null);
    place(history, new DOMRect(10, 10, 900, 600));
    place(bench, new DOMRect(40, 120, 800, 400));
    expect(findBench(root)).toEqual({ element: bench, initial: whole });
    bench.remove();
    expect(findBench(root)).toBeUndefined();
  });
});
