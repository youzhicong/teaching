// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { PictureNote } from '../workshop/picture-report';

import { describe, expect, it } from 'vitest';

import { pictureReport } from '../workshop/picture-report';

const lesson: Lesson = {
  book: '本校物理选修课',
  lessonId: 1,
  published: true,
  scene: 'polarization',
  stage: '高中',
  subject: '物理',
  summary: '',
  title: '偏振片的透光强度',
};
const sample: PictureNote = {
  group: '第一组',
  image: 'data:image/png;base64,iVBORw0KGgo=',
  note: '光先被检偏片挡住，\n屏上强度为 0。',
};
const prompt = '两次都加了同一片，为什么亮度不同？';

function parse(html: string) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('课堂截图讲评报告', () => {
  it('按组保留截图与说明，并带上本校教材和课堂提问', () => {
    const second = {
      group: '第二组',
      image: 'data:image/webp;base64,UklGRg==',
      note: '插在中间时，两段都能部分透光。'.repeat(45),
    };
    const html = pictureReport(lesson, prompt, [sample, second]);
    const doc = parse(html);
    expect(doc.documentElement.lang).toBe('zh-CN');
    expect(doc.title).toContain(lesson.title);
    expect(doc.querySelector('header')?.textContent).toContain('高中物理');
    expect(doc.body.textContent).toContain(lesson.book);
    expect(doc.body.textContent).toContain(prompt);
    const cards = doc.querySelectorAll('main > article');
    expect(cards).toHaveLength(2);
    for (const [i, row] of [sample, second].entries()) {
      const card = cards[i];
      expect(card?.querySelector('h2')?.textContent).toBe(row.group);
      expect(card?.querySelector('img')?.getAttribute('src')).toBe(row.image);
      expect(card?.querySelector('p')?.textContent).toContain(row.note);
    }
    expect(html).toContain('A4 landscape');
    expect(html).toContain('object-fit:contain');
  });

  it('单图讲评可省略提问或解释，组名为空时仍有图片说明', () => {
    const image = 'data:image/jpeg;base64,/9j/2Q==';
    const doc = parse(
      pictureReport(lesson, '  ', [{ group: '', note: '', image }]),
    );
    expect(doc.querySelectorAll('article')).toHaveLength(1);
    expect(doc.querySelector('img')?.getAttribute('src')).toBe(image);
    expect(doc.querySelector('img')?.getAttribute('alt')).toContain('第 1 组');
    expect(doc.querySelector('p')).toBeNull();
  });

  it('用户输入按纯文本保留，过滤外部图片、临时地址和非位图内容', () => {
    const text = '“A” & B <普通文本> "第一组"';
    const invalid = [
      '',
      'blob:temporary',
      'https://example.invalid/board.png',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:image/png;base64,',
      'data:image/png;base64,QQ=',
      'data:image/png;base64,QQ=="',
    ].map((image) => ({ ...sample, image }));
    const doc = parse(
      pictureReport({ ...lesson, book: text, title: text }, text, [
        ...invalid,
        { ...sample, group: text, note: text },
      ]),
    );
    expect(doc.querySelectorAll('img')).toHaveLength(1);
    expect(doc.querySelector('img')?.getAttribute('alt')).toContain(text);
    expect(doc.querySelector('article p')?.textContent).toContain(text);
    expect(doc.querySelector('header p')?.textContent).toContain(text);
    expect(doc.querySelector('header h1')?.textContent).toContain(text);
    expect(doc.querySelector('header small')?.textContent).toContain(text);
    expect(doc.querySelector('script, iframe, link')).toBeNull();
    expect(
      doc.querySelector('meta[http-equiv]')?.getAttribute('content'),
    ).toContain("default-src 'none'");
  });
});
