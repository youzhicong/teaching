import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

import { lessonList } from './lesson-list.mjs';

const lessons = await lessonList();
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--disable-webgl'],
});
const errors = [];
const base = 'http://127.0.0.1:5666/';
const file = pathToFileURL('课件/七科互动课堂.html').href;
async function check(offline) {
  const p = await browser.newPage({
    offline,
    viewport: { width: offline ? 1024 : 1280, height: offline ? 768 : 720 },
  });
  p.setDefaultTimeout(13000);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  p.on('request', (r) => {
    if (offline && /^https?:/.test(r.url())) {
      errors.push('断网版请求联网');
    }
  });
  await p.goto(offline ? file : base + '#ohm');
  const button = (name) => p.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  const open = async () => {
    if (offline) {
      await p
        .locator('.lesson')
        .nth(lessons.findIndex((l) => l.scene === 'ohm'))
        .evaluate((el) => el.click());
    }
    await click('随堂练习');
  };
  const board = p.locator('.practice-board');
  const fields = board.locator('.reason');
  const options = board.locator('.option');
  const vote = async (i, reason) => {
    await options.nth(i).click();
    await fields.fill(reason);
    await fields.press('Enter');
  };
  const save = async (name) => {
    const download = p.waitForEvent('download');
    await click(name);
    const item = await download;
    return readFile(await item.path(), 'utf8');
  };
  await open();
  await p.getByLabel('学习单教材标注').fill('本校八年级 <上>');
  await fields.fill('首答草稿');
  await click('返回实验');
  assert.equal(await board.count(), 0);
  await click('随堂练习');
  assert.equal(await fields.inputValue(), '首答草稿');
  await vote(0, '只看了电压');
  await p.keyboard.press('B');
  await p.keyboard.press('Enter');
  assert.equal(
    await board.locator('.groups button').nth(2).getAttribute('aria-pressed'),
    'true',
  );
  await vote(2, '电阻都为 10 Ω');
  assert.equal(await board.locator('.correct,.chart,.review').count(), 0);
  assert.ok(!(await board.innerText()).includes('只看了电压'));
  await click('展示分布');
  await click('动手验证');
  await click('代入乙');
  assert.match(await board.locator('.verify').innerText(), /两个条件同时改变/);
  await click('将当前值设为参照');
  await click('代入丙');
  assert.match(await board.locator('.verify').innerText(), /相差 0.6 A/);
  await click('回到题目');
  assert.equal(await board.locator('.correct').count(), 0);
  assert.ok((await board.innerText()).includes('只看了电压'));
  assert.ok(!(await board.innerText()).includes('第 1 组'));
  await click('返回实验');
  await click('随堂练习');
  await click('讨论后再答');
  assert.equal(await board.locator('.groups button').count(), 3);
  await vote(2, '电阻也要相同');
  await board.locator('.groups button').nth(2).click();
  await vote(2, '仍然选乙和丙');
  await click('揭晓答案');
  assert.equal(await board.locator('.correct').count(), 1);
  assert.ok(
    (await board.innerText()).includes('2 组中，1 组改选，答对 1 → 2 组'),
  );
  const paper = await save('下载学习单');
  assert.ok(paper.includes('本校八年级 &lt;上&gt;'));
  assert.doesNotMatch(paper, /只看了电压|第 1 组|参考选项|电阻也要相同/);
  const report = await save('教师报告');
  assert.match(report, /电阻也要相同/);
  assert.match(report, /参考选项/);
  assert.match(report, /只看了电压/);
  await click('下一题 →');
  await vote(0, '另一个理由');
  await p.reload();
  await open();
  assert.ok((await board.innerText()).includes('第 2 / 3 题'));
  await click('本题重练');
  await click('确定清空');
  assert.ok((await board.innerText()).includes('0 / 6 组'));
  await board.locator('.bar button').first().click();
  assert.equal(await board.locator('.correct').count(), 1);
  await click('全课重练');
  await click('取消');
  assert.equal(await board.locator('.correct').count(), 1);
  await click('全课重练');
  await click('确定清空');
  assert.equal(await board.locator('.correct').count(), 0);
  await p.locator('.pc-back').click();
  const selector = offline ? '.library .lesson' : 'article a';
  await p.locator(selector).first().waitFor();
  assert.equal(await p.locator(selector).count(), lessons.length);
  console.log(offline ? '断网' : '联网', '两轮投票、保留草稿、下载与重练通过');
  const results = [];
  for (let start = 0; start < lessons.length; start += 25) {
    const data = await p.evaluate(
      async ({ start, selector }) => {
        const wait = () => new Promise((resolve) => setTimeout(resolve, 0));
        const until = async (sel) => {
          for (let i = 0; i < 200; i++) {
            const found = document.querySelector(sel);
            if (found) {
              return found;
            }
            await wait();
          }
          throw new Error('未找到 ' + sel + ' ' + location.hash);
        };
        const summary = [];
        for (let n = start; n < start + 25; n++) {
          await until(selector);
          const card = document.querySelectorAll(selector)[n];
          const name = card
            .querySelector(selector === 'article a' ? 'b' : 'strong')
            .textContent.trim();
          card.click();
          (await until('.class-exercises')).click();
          const panel = await until('.practice-board');
          if (
            document.querySelector('.pc-head h1').textContent.trim() !== name
          ) {
            throw new Error('课题不一致 ' + name);
          }
          const stems = [];
          const tabs = panel.querySelectorAll('.bar button');
          for (let i = 0; i < 3; i++) {
            tabs[i].click();
            await Promise.resolve();
            const paper = panel.querySelector('.paper');
            if (
              paper.querySelectorAll('.option').length !== 3 ||
              paper.querySelector('.correct') ||
              panel.scrollWidth > panel.clientWidth + 1 ||
              paper.scrollWidth > paper.clientWidth + 1 ||
              paper.scrollHeight > paper.clientHeight + 1
            ) {
              throw new Error(
                '显示异常 ' +
                  name +
                  ' 题 ' +
                  (i + 1) +
                  ' ' +
                  [
                    paper.scrollWidth,
                    paper.clientWidth,
                    paper.scrollHeight,
                    paper.clientHeight,
                  ],
              );
            }
            stems.push(paper.querySelector('h2').textContent);
            const reveal = [...panel.querySelectorAll('.side button')].find(
              (b) => b.textContent.trim() === '揭晓答案',
            );
            reveal.click();
            await Promise.resolve();
            if (
              !paper.querySelector('.correct') ||
              !paper.querySelector('.explain')?.textContent
            ) {
              throw new Error('没有参考选项 ' + name);
            }
            const verify = paper.querySelector('.verify-toggle');
            if (verify) {
              verify.click();
              await Promise.resolve();
              const controls = paper.querySelector('.verify');
              const evidence = controls.querySelector('.clue');
              if (evidence) {
                evidence.click();
                await Promise.resolve();
                if (!evidence.querySelector('strong')) {
                  throw new Error('无法核对材料 ' + name);
                }
              } else {
                controls.querySelector('.presets button').click();
                await Promise.resolve();
                if (
                  controls.querySelectorAll('input[type=number]').length !==
                    2 ||
                  /NaN|undefined/.test(controls.innerText)
                ) {
                  throw new Error('验证读数异常 ' + name);
                }
              }
              if (paper.scrollWidth > paper.clientWidth + 1) {
                throw new Error(
                  '验证区溢出 ' +
                    name +
                    ' ' +
                    [paper.scrollWidth, paper.clientWidth],
                );
              }
            }
          }
          if (new Set(stems).size !== 3) {
            throw new Error('切题失败 ' + name);
          }
          summary.push([name, ...stems]);
          document.querySelector('.pc-back').click();
          await wait();
        }
        return summary;
      },
      { start, selector },
    );
    results.push(...data);
  }
  assert.equal(results.length, 300);
  console.log(
    offline ? '断网' : '联网',
    results.length + ' 课，逐课打开三道题通过',
  );
  await p.close();
  return results;
}
try {
  const online = await check(false);
  const offline = await check(true);
  const normalize = (list) => list.map((row) => row.slice(1).join(' ')).sort();
  assert.deepEqual(normalize(online), normalize(offline));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
