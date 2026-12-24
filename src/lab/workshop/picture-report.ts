import type { Lesson } from '@/api/teaching/model';

export interface PictureNote {
  group: string;
  note: string;
  image: string;
}

const printStyle = [
  ':root{--ink:rgb(22 52 50);--accent:rgb(5 107 96);--line:rgb(196 214 207);--paper:rgb(246 248 241)}',
  'body{margin:24px auto;padding:0 2vw;max-width:1800px;color:var(--ink);font:18px/1.55 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}',
  'header{border-bottom:2px solid var(--accent);padding-bottom:.55em;break-inside:avoid}',
  'h1,h2,p{margin:.25em 0}h1{font-size:1.55em}h2{font-size:1.15em;break-after:avoid}',
  'p{white-space:pre-wrap}small,b,h2{color:var(--accent)}b{margin-right:1em}',
  'main{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:1.25em}',
  'article{min-width:0;margin-top:.5em}',
  'img{display:block;box-sizing:border-box;width:100%;height:58vh;object-fit:contain;border:1px solid var(--line);background:var(--paper);break-inside:avoid}',
  '@page{size:A4 landscape;margin:12mm}',
  '@media print{body{margin:0;padding:0;font-size:10pt}img{height:82mm}article:only-child img{height:102mm}}',
].join('\n');

// 这里只嵌入画布导出的位图。离线报告不引用临时地址或网络图片。
function isPicture({ image }: PictureNote) {
  return (
    /^data:image\/(?:png|jpeg|webp);base64,[\d+/A-Za-z]+={0,2}$/.test(image) &&
    (image.length - image.indexOf(',') - 1) % 4 === 0
  );
}

export function pictureReport(
  lesson: Lesson,
  question: string,
  notes: PictureNote[],
) {
  const title = lesson.title + ' · 截图讲评';
  const doc = document.implementation.createHTMLDocument();
  doc.documentElement.lang = 'zh-CN';
  function add(parent: HTMLElement, tag: string, text = '') {
    const node = doc.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  add(doc.head, 'meta').setAttribute('charset', 'utf-8');
  doc.title = title;
  const policy = add(doc.head, 'meta');
  policy.setAttribute('http-equiv', 'Content-Security-Policy');
  policy.setAttribute(
    'content',
    "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'",
  );
  add(doc.head, 'style', printStyle);
  const header = add(doc.body, 'header');
  add(header, 'small', lesson.stage + lesson.subject + ' · ' + lesson.book);
  add(header, 'h1', title);
  if (question.trim()) {
    const prompt = add(header, 'p');
    add(prompt, 'b', '课堂提问');
    prompt.append(question);
  }
  const main = add(doc.body, 'main');
  for (const [i, row] of notes.filter(isPicture).slice(0, 2).entries()) {
    const card = add(main, 'article');
    const group = row.group.trim() || '第 ' + (i + 1) + ' 组';
    add(card, 'h2', group);
    const picture = add(card, 'img');
    picture.setAttribute('alt', group + '的截图与批注');
    picture.setAttribute('src', row.image);
    if (row.note.trim()) {
      const explanation = add(card, 'p');
      add(explanation, 'b', '学生解释');
      explanation.append(row.note);
    }
  }
  return '<!doctype html>\n' + doc.documentElement.outerHTML;
}
