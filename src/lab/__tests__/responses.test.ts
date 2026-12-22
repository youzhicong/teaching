import { nextTick } from 'vue';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { lessonReport } from '../workshop/lesson-report';
import { useResponses } from '../workshop/responses';

const prompts = ['如何得到六边形？', '面积如何变化？'];
afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('课堂轮流回答', () => {
  it('按题和小组编号保留回答，改名和重名都不串组', () => {
    const r = useResponses('slice', prompts);
    r.group.value = '青松';
    r.prediction.value = '从一个角切';
    r.select(1);
    r.group.value = '青松';
    expect(r.prediction.value).toBe('');
    r.prediction.value = '切面经过中心';
    r.thought.value = '经过六个面';
    r.group.value = '飞鸟';
    expect(r.filled.value).toBe(2);
    r.question.value = '面积如何变化？';
    expect(r.thought.value).toBe('');
    r.prediction.value = '变大';
    r.question.value = '如何得到六边形？';
    expect(r.thought.value).toBe('经过六个面');
    expect(r.cards.value[1]?.group).toBe('飞鸟');
    r.select(0);
    expect(r.prediction.value).toBe('从一个角切');
    r.prediction.value = '';
    expect(r.filled.value).toBe(1);
    expect(r.drafts.value).toHaveLength(2);
  });
  it('改变组数保留已有发言，刷新恢复，清空仅作用于当前课例', async () => {
    const r = useResponses('slice', prompts);
    const other = useResponses('lever', ['如何平衡？']);
    other.prediction.value = '移动挂点';
    r.count.value = 13;
    r.select(12);
    r.prediction.value = '第十三组';
    r.count.value = 2;
    expect(r.active.value).toBe(0);
    expect(r.filled.value).toBe(0);
    await nextTick();
    const back = useResponses('slice', prompts);
    expect(back.count.value).toBe(2);
    back.count.value = 13;
    expect(back.cards.value[12]?.prediction).toBe('第十三组');
    back.clear();
    await nextTick();
    expect(useResponses('slice', prompts).drafts.value).toHaveLength(0);
    expect(useResponses('lever', []).prediction.value).toBe('移动挂点');
  });
  it('无法写入暂存空间也可继续发言', async () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('空间不足');
      },
    });
    const r = useResponses('water', prompts);
    r.prediction.value = '折线形';
    await nextTick();
    expect(r.volatile.value).toBe(true);
    expect(r.cards.value[0]?.prediction).toBe('折线形');
  });
  it('报告也保留没有实验数据的发言，课堂输入仅显示为文字', () => {
    const r = useResponses('slice', prompts);
    r.group.value = 'A & B';
    r.prediction.value = '<img src=x>';
    r.thought.value = '大于 2，也可能 < 7';
    const html = lessonReport('数学', [], r.drafts.value, [], []);
    expect(html).toContain('A &amp; B');
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).not.toContain('<img src=x>');
    expect(html).toContain('大于 2，也可能 &lt; 7');
  });
});
