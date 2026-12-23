import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const errors = [];
const lessons = (await lessonList()).filter((l) => l.stage === '高中');
const base = 'http://127.0.0.1:5666/high-school.html';
const local = pathToFileURL('课件/高中互动课堂.html').href;
async function check(offline) {
  const p = await browser.newPage({
    offline,
    viewport: { width: offline ? 1024 : 1280, height: offline ? 768 : 720 },
  });
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  p.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      errors.push(r.url());
    }
  });
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => btn(name).click();
  const field = (name) => p.getByLabel(name, { exact: true });
  const history = () => p.locator('.wave-lab .log').click();
  const cells = p.locator('.library .lesson');
  const feedback = () => p.locator('.wave-lab .feedback').innerText();
  const enter = async (n) => {
    await p
      .locator('.picks article')
      .nth(n)
      .getByRole('button', { name: '进入课堂 →' })
      .click();
  };
  await p.goto(offline ? local : base);
  await cells.first().waitFor();
  assert.equal(await cells.count(), 140);
  assert.equal(await btn('初中').count(), 0);
  if (offline) {
    const next = p.context().waitForEvent('page');
    await p.getByRole('link', { name: '打印高中学习单' }).click();
    const print = await next;
    await print.locator('details').first().waitFor();
    assert.equal(await print.locator('details').count(), 7);
    assert.equal(await print.locator('li').count(), 140);
    assert.equal(await print.locator('a[href*="初中"]').count(), 0);
    await print.close();
  }
  for (const subject of new Set(lessons.map((l) => l.subject))) {
    const list = lessons.filter((l) => l.subject === subject);
    await click(subject);
    assert.equal(await cells.count(), list.length);
    assert.ok(await p.locator('.picks article').count());
  }
  await click('全部');
  await p.locator('.picks article').first().getByText('教师提示').click();
  assert.match(await p.locator('.picks .review').innerText(), /550 nm/);
  await enter(0);
  await click('光屏测量');
  const plot = p.locator('.fringe-screen').first();
  const curve = () => plot.locator('polyline').getAttribute('points');
  const initial = await curve();
  const knob = plot.locator('.cursor circle').first();
  const box = await knob.boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x - 48, box.y + box.height / 2, { steps: 6 });
  await p.mouse.up();
  assert.ok(Number(await field('游标 A 位置').inputValue()) < -3);
  await click('示范对线');
  await plot.locator('.cursor').first().press('ArrowLeft');
  assert.equal(await field('游标 A 位置').inputValue(), '-2.21');
  await field('游标 A 位置').fill('-2.2');
  await field('游标 A 位置').blur();
  await field('间隔数').fill('5');
  await field('反算波长').fill('440');
  await field('光屏测量理由').fill('数了五条亮纹');
  await click('核对并记录');
  assert.match(await feedback(), /只有 4 个间隔/);
  await click('下一组复测');
  assert.equal(await field('间隔数').inputValue(), '');
  await field('间隔数').fill('4');
  await field('反算波长').fill('550');
  await click('核对并记录');
  assert.match(await feedback(), /测量与反算通过/);
  await click('遮住一缝');
  assert.notEqual(await curve(), initial);
  await click('记录遮挡现象');
  assert.match(await feedback(), /中央强度/);
  await history();
  assert.equal(await p.locator('.compare svg').count(), 2);
  assert.match(await p.locator('.history .rule').innerText(), /干涉条纹消失/);
  const d = p.waitForEvent('download');
  await click('导出测量');
  const doc = await readFile(await (await d).path(), 'utf8');
  for (const part of [
    '第 2 组',
    '数了五条亮纹',
    '440 nm',
    '550 nm',
    '遮住一缝',
  ]) {
    assert.ok(doc.includes(part), part);
  }
  await btn('恢复摆法').first().click();
  assert.equal(await curve(), initial);
  await click('红光');
  assert.notEqual(await curve(), initial);
  await click('示范对线');
  assert.equal(await field('游标 B 位置').inputValue(), '2.60');
  await p.reload();
  await click('光屏测量');
  assert.match(await p.locator('.log').innerText(), /3/);
  await history();
  await click('清空测量');
  await click('确认清空测量');
  assert.match(await p.locator('.log').innerText(), /0/);
  await p.locator('.pc-back').click();
  await enter(2);
  await click('光屏测量');
  await field('反算波长').fill('1200');
  await click('核对并记录');
  assert.match(await feedback(), /漏除了 2/);
  await field('反算波长').fill('600');
  await click('核对并记录');
  assert.match(await feedback(), /测量与反算通过/);
  await field('单缝宽度').fill('0.1');
  await click('示范对线');
  assert.equal(await field('游标 B 位置').inputValue(), '6.00');
  await p.locator('.pc-back').click();
  await enter(1);
  await click('滴定实操');
  await field('滴定任务').selectOption('2');
  await click('近等量点');
  await click('加 0.25 mL');
  await click('加 0.25 mL');
  await field('滴定管终读').waitFor();
  await click('滴定分析');
  assert.match(
    await p.locator('.burette-result').innerText(),
    /读数差 20.00 mL · 入瓶 19.70 mL/,
  );
  await p.locator('.pc-back').click();
  await cells.first().waitFor();
  await p.getByText('记录本节试课反馈').click();
  assert.equal(await field('试课课题').inputValue(), 'titration');
  await field('备课分钟数').fill('6');
  await field('复测组数').fill('5');
  await field('独立纠错组数').fill('4');
  await p.getByLabel('愿意再用吗').selectOption({ label: '愿意' });
  const outcome = p.waitForEvent('download');
  await click('下载试课记录');
  const review = await readFile(await (await outcome).path(), 'utf8');
  assert.match(review, /80.0%/);
  assert.match(review, /滴定/);
  console.log(
    offline ? '断网' : '联网',
    '高中七科筛选、双缝拖动和错答、单缝复测、分组导出、滴定对照通过',
  );
  const visited = await p.evaluate(async () => {
    const wait = () => new Promise((resolve) => setTimeout(resolve, 0));
    async function find(selector) {
      for (let k = 0; k < 150; k++) {
        const el = document.querySelector(selector);
        if (el) {
          return el;
        }
        await wait();
      }
      throw new Error(location.hash + ' 找不到 ' + selector);
    }
    const ids = [];
    for (let i = 0; i < 140; i++) {
      await find('.lesson');
      document.querySelectorAll('.lesson')[i].click();
      (await find('.class-exercises')).click();
      const board = await find('.practice-board');
      ids.push(location.hash.slice(1));
      for (let j = 0; j < 3; j++) {
        board.querySelectorAll('.bar button')[j].click();
        await Promise.resolve();
        if (
          board.querySelectorAll('.option').length !== 3 ||
          !board.querySelector('h2')?.textContent
        ) {
          throw new Error(location.hash + ' 练习显示异常');
        }
      }
      document.querySelector('.pc-back').click();
      await wait();
    }
    return ids;
  });
  assert.deepEqual(visited.sort(), lessons.map((l) => l.scene).sort());
  console.log(
    offline ? '断网' : '联网',
    '140 节高中课、420 道随堂练习逐题打开通过',
  );
  await p.close();
}
try {
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
