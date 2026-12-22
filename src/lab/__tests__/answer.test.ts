import { describe, expect, it } from 'vitest';

import { firstGuess, readPrediction } from '../workshop/answer';

describe('课堂输入', () => {
  it('数学支持全角数字、中文边数和常用图形名称', () => {
    for (const text of ['３', '三角形', '3 条边', '三边形', '等边三角形']) {
      expect(readPrediction(text, true)).toBe(3);
    }
    expect(readPrediction('正方形', true)).toBe(4);
    expect(readPrediction('五边形', true)).toBe(5);
    expect(readPrediction('正六边形', true)).toBe(6);
  });
  it('杠杆允许输入对应的刻度', () => {
    expect(readPrediction('第 ４ 格', false)).toBe(4);
    expect(readPrediction('第六个刻度', false)).toBe(6);
    expect(readPrediction('两格', false)).toBe(2);
  });
  it('不从含糊或超范围的文本中推断数字', () => {
    for (const text of [
      '',
      '-1',
      '5.2',
      '2+2',
      '7',
      '三或四',
      '三格',
      '四角形',
    ]) {
      expect(readPrediction(text, true)).toBeUndefined();
    }
    for (const text of ['0', '-1', '8', '3条边', '第五边形']) {
      expect(readPrediction(text, false)).toBeUndefined();
    }
    expect(firstGuess('我猜有三条边，因为切到了三个面。', true)).toBe('三条边');
    expect(firstGuess('为什么不能是三角形？', true)).toBe('');
    expect(firstGuess('第4格还是第6格？', false)).toBe('');
  });
});
