import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const local = pathToFileURL('课件/高中互动课堂.html').href;
const online = 'http://127.0.0.1:5666/high-school.html';
const scenes = (await lessonList())
  .filter((l) => l.stage === '高中')
  .map((l) => l.scene);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const errors = [];
async function check(offline) {
  const base = offline ? local : online;
  const p = await browser.newPage({
    offline,
    viewport: offline
      ? { width: 1024, height: 768 }
      : { width: 1280, height: 720 },
  });
  p.setDefaultTimeout(9000);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  p.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      errors.push(r.url());
    }
  });
  const board = p.locator('.investigation');
  const click = (name) =>
    board.getByRole('button', { name, exact: true }).click();
  const input = (name) => board.getByLabel(name, { exact: true });
  const answer = input('探究答案');
  const reason = input('探究理由');
  const feedback = board.locator('.stage .feedback');
  async function slide(name, value) {
    await input(name).evaluate((el, n) => {
      el.value = String(n);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  }
  async function submit(pass) {
    await click('核对并记录');
    assert.equal(
      await feedback
        .locator('b')
        .innerText()
        .then((s) => s.startsWith('任务条件满足')),
      pass,
      p.url(),
    );
  }
  async function open(scene, label) {
    await p.goto(base + '#' + scene + '/explore');
    await board.locator('header b').getByText(label, { exact: true }).waitFor();
  }
  await p.goto(base);
  const nav = p.locator('.picks nav button');
  await nav.first().waitFor();
  assert.equal(await nav.count(), 7);
  await nav.first().click();
  await board.waitFor();
  assert.ok(p.url().endsWith('#sine/explore'));
  const plot = board.locator('.geometry');
  const rect = await plot.boundingBox();
  await p.mouse.move(
    rect.x + (rect.width * 225) / 860,
    rect.y + (rect.height * 89) / 340,
  );
  await p.mouse.down();
  await p.mouse.move(
    rect.x + (rect.width * 179) / 860,
    rect.y + (rect.height * 80) / 340,
    { steps: 5 },
  );
  await p.mouse.up();
  assert.equal(await input('旋转角').inputValue(), '90');
  await answer.fill('1');
  await submit(true);
  await open('forces', '向量作图');
  await answer.fill('10');
  await reason.fill('直接相加 <甲>');
  await submit(false);
  assert.match(await feedback.innerText(), /同向/);
  await click('下一组接手 →');
  assert.equal(await answer.inputValue(), '');
  assert.equal(await reason.inputValue(), '');
  await answer.fill('8.66');
  await reason.fill('合力是对角线');
  await submit(true);
  await click('分组对照 · 2');
  const previous = board.locator('.previous');
  assert.equal(await previous.count(), 2);
  assert.match(await previous.first().innerText(), /第 1 组/);
  assert.match(await previous.last().innerText(), /第 2 组/);
  assert.match(await previous.first().innerText(), /需要再试/);
  assert.match(await previous.last().innerText(), /任务条件满足/);
  const download = p.waitForEvent('download');
  await click('导出探究');
  const report = await readFile(await (await download).path(), 'utf8');
  assert.match(report, /直接相加 &lt;甲&gt;/);
  assert.match(report, /合力是对角线/);
  await previous.first().getByRole('button', { name: '恢复条件' }).click();
  assert.equal(await answer.inputValue(), '');
  await slide('夹角', 180);
  await answer.fill('0');
  await submit(true);
  await p.reload();
  await click('分组对照 · 3');
  await click('清空本课探究记录');
  await click('取消');
  await click('清空本课探究记录');
  await click('确认清空');
  assert.ok(
    await board.getByRole('button', { name: '分组对照 · 0' }).isDisabled(),
  );
  await open('chemicalbalance', '平衡推演');
  await click('播放推演');
  await p.waitForFunction(
    () => Number(document.querySelector('[aria-label="平衡进度"]').value) > 0,
  );
  await click('暂停推演');
  await slide('平衡进度', 100);
  assert.match(await board.locator('.reaction').textContent(), /正逆速率相等/);
  await answer.fill('0.50');
  await submit(false);
  await answer.fill('0.67');
  await submit(true);
  await open('population', '样方调查');
  await click('只挑最密处');
  await answer.fill('8.5');
  await submit(true);
  assert.match(await feedback.innerText(), /高估/);
  await click('随机抽四格');
  assert.equal(await board.locator('.cell[aria-pressed=true]').count(), 4);
  await open('tengwang', '选景写句');
  await click('楼阁');
  await click('飞鸟');
  assert.ok(
    await board.getByRole('button', { name: '核对并记录' }).isDisabled(),
  );
  await reason.fill('飞鸟掠过重檐。');
  await click('暂不揭晓');
  await click('记录回答');
  assert.equal(await feedback.count(), 0);
  await click('分组对照 · 1');
  assert.equal(await board.locator('.previous .feedback').count(), 0);
  await click('揭晓结果');
  assert.match(
    await board.locator('.previous .feedback').innerText(),
    /选景符合/,
  );
  await open('documents', '史料互证');
  await board.locator('.archive button').nth(1).click();
  await board.locator('.archive button').nth(3).click();
  await reason.fill('收费记录与乘船日记能互证。');
  await submit(true);
  await open('budget', '预算听证');
  await reason.fill('优先保障夜间照明');
  await submit(false);
  assert.match(await feedback.innerText(), /超支 10/);
  await slide('绿化经费', 30);
  await slide('照明经费', 35);
  await submit(true);
  await open('gravity', '反推条件');
  await answer.fill('0.11111');
  assert.ok(
    await board.getByRole('button', { name: '代入预测值' }).isDisabled(),
  );
  await answer.fill('1.225');
  await click('代入预测值');
  assert.equal(await input('调整反推条件').inputValue(), '45');
  await submit(true);
  assert.match(await feedback.innerText(), /预测命中/);
  await open('mitosis', '线索配对');
  const options = board.locator('.pair > div:last-child button');
  for (const label of ['后期', '中期', '末期']) {
    await options.filter({ hasText: label }).click();
  }
  await submit(true);
  await p.locator('.pc-back').click();
  await nav.first().waitFor();
  const visited = await p.evaluate(async () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
    async function find(selector) {
      for (let i = 0; i < 80; i++) {
        const el = document.querySelector(selector);
        if (el) {
          return el;
        }
        await pause();
      }
      throw new Error(location.hash + ' 找不到 ' + selector);
    }
    const ids = [];
    for (let i = 0; i < 140; i++) {
      await find('.lesson');
      document.querySelectorAll('.lesson')[i].click();
      (await find('.investigate-toggle')).click();
      const panel = await find('.investigation');
      ids.push(location.hash.slice(1));
      for (let j = 0; j < 3; j++) {
        panel.querySelectorAll('header button')[j].click();
        await Promise.resolve();
        const controls = panel.querySelector('.drawing');
        if (
          !panel.querySelector('.stage h2')?.textContent ||
          !controls?.querySelector('svg,button,input') ||
          !panel.querySelector('textarea') ||
          panel.scrollWidth > panel.clientWidth + 1
        ) {
          throw new Error(location.hash + ' 任务 ' + (j + 1) + ' 未正常显示');
        }
      }
      document.querySelector('.pc-back').click();
      await pause();
    }
    return ids;
  });
  assert.deepEqual(visited.sort(), [...scenes].sort());
  console.log(
    offline ? '断网' : '联网',
    '七科操作、错答保留、两组对照、恢复、导出和 140 节课的 420 轮任务检查通过',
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
